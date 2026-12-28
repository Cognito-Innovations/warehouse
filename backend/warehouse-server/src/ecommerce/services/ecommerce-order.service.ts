import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { Repository, In, DataSource, EntityManager } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { InjectDataSource } from '@nestjs/typeorm';
import { CreateOrderDto } from '../dto/order/create-order.dto';
import { UserPreferencesService } from 'src/user-preferences/user-preferences.service';
import { DEFAULT_CURRENCY, PAYMENT_GATEWAY } from '../../shared/constants';
import { Status } from '../entities/ecommerce-payments.entity';
import { EcommercePayment } from '../entities/ecommerce-payments.entity';
import { EcommerceOrderReference } from '../entities/ecommerce-order-references.entity';
import {
  EcommerceUserProductStatus,
  UserProductStatus,
} from '../entities/ecommerce_user_products_status.entity';
import { EcommerceProduct } from '../entities/ecommerce-product.entity';
import { PaymentService } from './payment.service';
import { CartService } from './ecommerce-cart.service';
import { EcommerceUserDeliverySelection } from '../entities/ecommerce_user_delivery_selections.entity';
import { PayPalCaptureResource } from 'src/types/paypal-webhook.types';
import { isSupportedImage, isSupportedPdf } from '../utils/image_pdf.utils';
import { CloudinaryService } from 'src/shared/cloudinary.service';
import { UserAddress } from 'src/user_address/user_address.entity';

export interface OrderWithDetails extends EcommercePayment {
  total_amount: number;
  display_currency: string;
}

interface CurrencyInfo {
  code: string;
  symbol: string;
  rate: number;
}

interface AllOrderRow {
  quantity: string | number;
  payment_file_url: string;
  user_name: string;
  email_address: string;
  user_phone_number: string;
  user_address: string;
  product_name: string;
  size: string;
}

@Injectable()
export class OrderService {
  constructor(
    @InjectRepository(UserAddress)
    private userAddressRepository: Repository<UserAddress>,
    @InjectRepository(EcommerceUserProductStatus)
    private readonly cartRepository: Repository<EcommerceUserProductStatus>,
    @InjectRepository(EcommercePayment)
    private readonly paymentRepository: Repository<EcommercePayment>,
    @InjectRepository(EcommerceOrderReference)
    private readonly orderReferenceRepository: Repository<EcommerceOrderReference>,
    @InjectRepository(EcommerceUserProductStatus)
    private readonly userItemRepository: Repository<EcommerceUserProductStatus>,
    @InjectRepository(EcommerceProduct)
    private readonly productRepository: Repository<EcommerceProduct>,
    @InjectRepository(EcommerceUserDeliverySelection)
    private readonly deliverySelectionRepository: Repository<EcommerceUserDeliverySelection>,
    private readonly userPreferenceService: UserPreferencesService,
    private readonly paymentService: PaymentService,
    private readonly cartService: CartService,
    @InjectDataSource() private dataSource: DataSource,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  private roundCurrency(value: number): number {
    return Math.round((value + Number.EPSILON) * 100) / 100;
  }

  private generateOrderNumber(): string {
    // Last 6 digits of epoch milliseconds
    const timeBasedSuffix = (Date.now() % 1_000_000)
      .toString()
      .padStart(6, '0');

    // 4-character alphanumeric (A-Z, 0-9)
    const randomAlphaNumeric = Math.random()
      .toString(36)
      .substring(2, 6)
      .toUpperCase();

    return `ORD-${timeBasedSuffix}-${randomAlphaNumeric}`;
  }

  private calculateOrderPricing(
    items: EcommerceUserProductStatus[],
    currencyInfo: CurrencyInfo,
    deliveryFeeUSD: number,
  ) {
    let totalItemsPaidUSDRaw = 0;
    let totalDiscountUSD = 0;

    for (const item of items) {
      const product = item.product;

      const basePrice = Number(product?.price || 0);
      const discountPercentage = Number(product?.discount_percentage || 0);

      const discountPerUnitUSD = basePrice * (discountPercentage / 100);
      // const discountedUnitPriceUSD = basePrice - discountPerUnitUSD;

      totalDiscountUSD += discountPerUnitUSD * item.quantity;
      totalItemsPaidUSDRaw += basePrice * item.quantity;
    }

    const baseTotalUSD =
      totalItemsPaidUSDRaw - totalDiscountUSD + Number(deliveryFeeUSD || 0);

    const platformFeeUSD = baseTotalUSD * 0.05;

    const finalUSDTotal = baseTotalUSD + platformFeeUSD;

    return {
      finalUSDTotal: this.roundCurrency(finalUSDTotal),
      itemDetails: items.map((item) => ({
        product_id: item.product_id,
        quantity: item.quantity,
      })),
    };
  }

  private async decreaseProductStock(
    payment: EcommercePayment,
    manager?: EntityManager,
  ): Promise<void> {
    if (!manager) {
      for (const item of payment.items) {
        const product = item.product;
        const quantity = item.user_item?.quantity || 0;

        if (!product) continue;

        if (product.stock_quantity < quantity) {
          throw new BadRequestException(
            `Insufficient stock for product ${product.id}`,
          );
        }

        product.stock_quantity -= quantity;
        await this.productRepository.save(product);
      }

      return;
    }

    for (const item of payment.items) {
      const quantity = item.user_item?.quantity || 0;

      if (!quantity) continue;

      const lockedProduct = await manager.findOne(EcommerceProduct, {
        where: { id: item.product_id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!lockedProduct) {
        throw new NotFoundException(`Product ${item.product_id} not found`);
      }

      if (lockedProduct.stock_quantity < quantity) {
        throw new BadRequestException(
          `Insufficient stock for product ${lockedProduct.id}`,
        );
      }

      lockedProduct.stock_quantity -= quantity;

      await manager.save(EcommerceProduct, lockedProduct);
    }
  }

  async createOrder(
    userId: string,
    createOrderDto: CreateOrderDto,
  ): Promise<OrderWithDetails> {
    let savedPayment: EcommercePayment | null = null;

    if (!userId) {
      throw new BadRequestException('User not found');
    }

    const cartItems = await this.userItemRepository.find({
      where: { user_id: userId, status: UserProductStatus.CART },
      relations: ['product', 'product.measurements'],
    });

    if (!cartItems.length) {
      throw new BadRequestException('Cart is empty');
    }

    const placeOrderProducts = cartItems.filter((item) =>
      createOrderDto.product_ids.includes(item.product_id),
    );

    if (!placeOrderProducts.length) {
      throw new BadRequestException('No valid products to order');
    }

    for (const item of placeOrderProducts) {
      const product = item.product;

      if (!product) {
        throw new BadRequestException('Product not found');
      }

      if (product.stock_quantity <= 0) {
        throw new BadRequestException(
          `Product ${product.id} is not available in stock`,
        );
      }

      item.quantity = Math.min(item.quantity, product.stock_quantity);
    }

    const userCurrencyInfo =
      await this.userPreferenceService.getUserPreferredCurrency(userId);

    const sourceInfo = userCurrencyInfo || DEFAULT_CURRENCY;

    const selectedDelivery =
      await this.cartService.getSelectedDeliveryOption(userId);

    const deliveryFeeUSD = selectedDelivery
      ? Number(selectedDelivery.total_amount)
      : 0;

    const { finalUSDTotal, itemDetails } = this.calculateOrderPricing(
      placeOrderProducts,
      sourceInfo,
      deliveryFeeUSD,
    );

    // Generate order number
    const orderNumber = this.generateOrderNumber();
    // Create order
    const payment = this.paymentRepository.create({
      order_number: orderNumber,
      status: Status.PENDING,
      payment_gateway: PAYMENT_GATEWAY.UNKNOWN,
      payment_mode: 'UNKNOWN',
    });

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      savedPayment = await queryRunner.manager.save(payment);

      for (const item of placeOrderProducts) {
        const product = await queryRunner.manager.findOne(EcommerceProduct, {
          where: { id: item.product_id },
        });

        if (
          !product ||
          item.quantity <= 0 ||
          product.stock_quantity < item.quantity
        ) {
          throw new BadRequestException(
            `Insufficient stock for product ${item.product_id}`,
          );
        }
      }

      const orderReferences = itemDetails.map((detail) => {
        const correspondingUserItem = placeOrderProducts.find(
          (i) => i.product_id === detail.product_id,
        )!;
        return this.orderReferenceRepository.create({
          payment_id: savedPayment!.id,
          user_item_id: correspondingUserItem.id,
          product_id: detail.product_id,
        });
      });

      await queryRunner.manager.save(orderReferences);

      await queryRunner.commitTransaction();
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    } finally {
      await queryRunner.release();
    }

    await this.paymentService.createPayPalPaymentSession(
      savedPayment,
      orderNumber,
      finalUSDTotal,
    );

    return this.findOne(savedPayment.id);
  }

  async findAll(userId: string): Promise<OrderWithDetails[]> {
    const payments = await this.paymentRepository
      .createQueryBuilder('payment')
      .innerJoinAndSelect('payment.items', 'ref')
      .innerJoinAndSelect('ref.user_item', 'user_item')
      .innerJoinAndSelect('ref.product', 'product')
      .where('user_item.user_id = :userId', { userId })
      .andWhere('user_item.status = :itemStatus', {
        itemStatus: UserProductStatus.ORDERED,
      })
      .andWhere('payment.status = :paymentStatus', {
        paymentStatus: Status.PAID,
      })
      .orderBy('payment.created_at', 'DESC')
      .getMany();

    const userCurrency =
      await this.userPreferenceService.getUserPreferredCurrency(userId);
    const displayCurrency = userCurrency?.symbol || DEFAULT_CURRENCY.symbol;

    return payments.map((payment) => ({
      ...payment,
      items: payment.items,
      total_amount: payment.items.reduce(
        (sum, ref) =>
          sum + Number(ref.product.price) * (ref.user_item?.quantity || 0),
        0,
      ),
      display_currency: displayCurrency,
    })) as OrderWithDetails[];
  }
  async getAllOrders(): Promise<any[]> {
    const rows = await this.cartRepository
      .createQueryBuilder('cart')
      .leftJoin('cart.user', 'user')
      .leftJoin(UserAddress, 'address', 'address.user_id = user.id')
      .leftJoin('cart.product', 'product')
      .leftJoin('cart.measurement', 'measurement')
      .select([
        'cart.quantity AS "quantity"',
        'cart.payment_file_url AS "payment_file_url"',
        'user.name AS "user_name"',
        'user.email AS "email_address"',
        'user.phone_number AS "user_phone_number"',
        'address.address AS "user_address"',
        'product.name AS "product_name"',
        'measurement.label AS "size"',
      ])
      .where('cart.status = :status', {
        status: UserProductStatus.ORDERED,
      })
      .orderBy('cart.updated_at', 'DESC')
      .getRawMany<AllOrderRow>();

    return rows.map((row) => ({
      quantity: Number(row.quantity),
      payment_file_url: row.payment_file_url,
      user_name: row.user_name,
      email_address: row.email_address,
      phone_number: row.user_phone_number,
      address: row.user_address,
      product_name: row.product_name,
      size: row.size,
    }));
  }

  //TODO: Here is main logic, please revert when required of get all orders
  // async getAllOrders(): Promise<any[]> {
  // const cartItems = await this.cartRepository
  //   .createQueryBuilder('cart')
  //   .leftJoinAndSelect('cart.user', 'user')
  //   .leftJoinAndMapOne(
  //     'user.address',
  //     UserAddress,
  //     'address',
  //     'address.user_id = user.id',
  //   )
  //   .leftJoinAndSelect('cart.product', 'product')
  //   .leftJoinAndSelect('product.measurements', 'measurements')
  //   .where('cart.status = :status', {
  //     status: UserProductStatus.ORDERED,
  //   })
  //   .getMany();

  // return cartItems;
  // return this.paymentRepository

  //   .createQueryBuilder('payment')
  //   .innerJoin('payment.items', 'ref')
  //   .innerJoin('ref.user_item', 'user_item')
  //   .innerJoin('ref.product', 'product')
  //   .innerJoin('users', 'u', 'u.id = user_item.user_id')
  //   .select([
  //     'payment.id AS "id"',
  //     'payment.order_number AS "order_number"',
  //     'payment.status AS "status"',
  //     'payment.payment_mode AS "payment_mode"',
  //     'payment.created_at AS "created_at"',
  //     'payment.gateway_transaction_id AS "gateway_transaction_id"',
  //     'COUNT(ref.id) AS "items_count"',
  //     'SUM(product.price * user_item.quantity) AS "total_amount"',
  //     'user_item.user_id AS "user_id"',
  //     'u.name AS "user_name"',
  //   ])
  //   .where('payment.payment_gateway = :paymentGateway', {
  //     paymentGateway: PAYMENT_GATEWAY.PAYPAL,
  //   })
  //   .andWhere('payment.status = :paymentStatus', {
  //     paymentStatus: Status.PAID,
  //   })
  //   .andWhere('user_item.status = :itemStatus', {
  //     itemStatus: UserProductStatus.ORDERED,
  //   })
  //   .groupBy(
  //     `
  //     payment.id,
  //     payment.order_number,
  //     payment.status,
  //     payment.payment_mode,
  //     payment.created_at,
  //     payment.gateway_transaction_id,
  //     user_item.user_id,
  //     u.name
  //     `,
  //   )
  //   .orderBy('payment.created_at', 'DESC')
  //   .getRawMany();
  // }

  async findOne(id: string): Promise<OrderWithDetails> {
    const payment = await this.paymentRepository
      .createQueryBuilder('payment')
      .innerJoinAndSelect('payment.items', 'ref')
      .innerJoinAndSelect('ref.user_item', 'user_item')
      .innerJoinAndSelect('ref.product', 'product')
      .where('payment.id = :id', { id })
      .getOne();

    if (!payment) {
      throw new NotFoundException('Order not found');
    }

    const userId = payment.items[0]?.user_item?.user_id;

    const userCurrency =
      await this.userPreferenceService.getUserPreferredCurrency(userId);
    const displayCurrency = userCurrency?.symbol || DEFAULT_CURRENCY.symbol;

    const total_amount = payment.items.reduce(
      (sum, ref) =>
        sum + Number(ref.product.price) * (ref.user_item?.quantity || 0),
      0,
    );

    return {
      ...payment,
      items: payment.items,
      total_amount,
      display_currency: displayCurrency,
    } as OrderWithDetails;
  }

  async getOrdersByUser(userId: string): Promise<OrderWithDetails[]> {
    const payments = await this.paymentRepository
      .createQueryBuilder('payment')
      .innerJoinAndSelect('payment.items', 'ref')
      .innerJoinAndSelect('ref.user_item', 'user_item')
      .innerJoinAndSelect('ref.product', 'product')
      .where('user_item.user_id = :userId', { userId })
      .andWhere('user_item.status = :itemStatus', {
        itemStatus: UserProductStatus.ORDERED,
      })
      .andWhere('payment.status = :paymentStatus', {
        paymentStatus: Status.PAID,
      })
      .orderBy('payment.created_at', 'DESC')
      .getMany();

    if (!payments.length) return [];

    const userCurrency =
      await this.userPreferenceService.getUserPreferredCurrency(userId);

    const targetInfo: CurrencyInfo = userCurrency || DEFAULT_CURRENCY;

    const origCurrency =
      await this.userPreferenceService.getCurrencyInfoByCode('USD');

    const conversionFactor = origCurrency
      ? targetInfo.rate / origCurrency.rate
      : 1;

    return payments.map((payment) => ({
      ...payment,
      items: payment.items,
      total_amount: this.roundCurrency(
        payment.items.reduce(
          (sum, ref) =>
            sum + Number(ref.product.price) * (ref.user_item?.quantity || 0),
          0,
        ) * conversionFactor,
      ),
      display_currency: targetInfo.symbol,
    })) as OrderWithDetails[];
  }

  async findByOrderNumber(orderNumber: string): Promise<EcommercePayment> {
    const payment = await this.paymentRepository
      .createQueryBuilder('payment')
      .select('payment')
      .leftJoinAndSelect('payment.items', 'items')
      .leftJoinAndSelect('items.product', 'product')
      .leftJoinAndSelect('items.user_item', 'user_item')
      .where('payment.order_number = :orderNumber', { orderNumber })
      .getOne();

    if (!payment) {
      throw new NotFoundException('Order not found');
    }

    return payment;
  }

  processOrderByFile = async (
    orderId: string,
    file: Express.Multer.File,
  ): Promise<{ orderId: string }> => {
    const isImage = isSupportedImage(file) && file.size === file.buffer.length;
    const isPdf = isSupportedPdf(file);

    if (!isImage && !isPdf) {
      throw new BadRequestException(
        'The uploaded file is not a supported image or PDF',
      );
    }

    const uploadedFile = await this.cloudinaryService.uploadFile(
      file,
      'orders',
    );

    const payment_file_url = uploadedFile.secure_url;
    await this.processOrderPayment(orderId, payment_file_url);

    return {
      orderId,
    };
  };

  async updateOrderStatus(
    id: string,
    status: Status,
    comment?: string,
  ): Promise<EcommercePayment> {
    const payment = (await this.findOne(id)) as EcommercePayment;
    payment.status = status;

    return this.paymentRepository.save(payment);
  }

  async findByGatewayOrderId(
    gatewayOrderId: string,
  ): Promise<EcommercePayment | null> {
    return this.paymentRepository.findOne({
      where: { gateway_order_id: gatewayOrderId },
      relations: ['items', 'items.user_item', 'items.product'],
    });
  }

  async processWebhookCapture(
    orderId: string,
    webhookResource: PayPalCaptureResource,
  ): Promise<EcommercePayment> {
    try {
      const payment = (await this.findOne(orderId)) as EcommercePayment;

      const paypalOrderId =
        webhookResource?.supplementary_data?.related_ids?.order_id;

      if (!paypalOrderId) {
        return payment;
      }

      if (payment.gateway_order_id !== paypalOrderId) {
        return payment;
      }

      if (payment.status === Status.PAID) {
        return payment;
      }

      if (webhookResource.status !== 'COMPLETED') {
        return payment;
      }

      const captureData = {
        id: webhookResource.id,
        status: webhookResource.status,
        payment_source: webhookResource.payment_source,
        purchase_units: [
          {
            payments: {
              captures: [
                {
                  id: webhookResource.id,
                  status: webhookResource.status,
                },
              ],
            },
          },
        ],
      };

      this.paymentService.applyPayPalToOrder(payment, captureData);
      const payment_file_url = '';
      return this.finalizeSuccessfulPayment(payment, payment_file_url);
    } catch (error) {
      console.error('Webhook processing failed:', error);
      throw error;
    }
  }

  async processOrderPayment(
    orderId: string,
    payment_file_url: string,
  ): Promise<EcommercePayment> {
    try {
      const payment = (await this.findOne(orderId)) as EcommercePayment;

      if (payment.status === Status.PAID) {
        return payment;
      }

      if (payment.status !== Status.PENDING) {
        throw new BadRequestException(
          'Payment already processed or invalid status',
        );
      }

      // await this.paymentService.capturePayPalPayment(payment);
      // this.paymentService.applyPayPalToOrder(payment, captureData);

      return this.finalizeSuccessfulPayment(payment, payment_file_url);
    } catch (error) {
      console.error('Processing order payment failed:', error);
      throw error;
    }
  }

  private async finalizeSuccessfulPayment(
    payment: EcommercePayment,
    payment_file_url: string,
  ): Promise<EcommercePayment> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const lockedPayment = await queryRunner.manager
        .getRepository(EcommercePayment)
        .createQueryBuilder('p')
        .leftJoinAndSelect('p.items', 'items')
        .leftJoinAndSelect('items.user_item', 'user_item')
        .leftJoinAndSelect('items.product', 'product')
        .where('p.id = :id', { id: payment.id })
        .setLock('pessimistic_write', undefined, ['p'])
        .getOne();

      if (!lockedPayment) {
        throw new NotFoundException('Order not found');
      }

      // Idempotency check against the database record
      if (lockedPayment.status === Status.PAID) {
        await queryRunner.commitTransaction();
        return lockedPayment;
      }

      if (lockedPayment.status !== Status.PENDING) {
        throw new BadRequestException(
          'Payment already processed or invalid status',
        );
      }

      await this.decreaseProductStock(lockedPayment, queryRunner.manager);
      const userItemIds = lockedPayment.items.map((item) => item.user_item_id);

      await queryRunner.manager.update(
        EcommerceUserProductStatus,
        {
          id: In(userItemIds),
          status: UserProductStatus.CART,
        },
        {
          status: UserProductStatus.ORDERED,
          payment_file_url,
        },
      );
      lockedPayment.status = Status.PAID;
      await queryRunner.manager.save(lockedPayment);

      await queryRunner.commitTransaction();

      const userId = lockedPayment.items[0]?.user_item?.user_id;
      if (userId) {
        await this.cartService.clearSelectedDeliveryOption(userId);
      }

      return lockedPayment;
    } catch (err) {
      if (queryRunner.isTransactionActive) {
        await queryRunner.rollbackTransaction();
      }
      throw err;
    } finally {
      await queryRunner.release();
    }
  }
}
