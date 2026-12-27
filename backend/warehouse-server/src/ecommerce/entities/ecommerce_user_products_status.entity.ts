import { BaseTimestampEntity } from 'src/shared/entities/base-timestamp.entity';
import {
  Column,
  Entity,
  PrimaryGeneratedColumn,
  ManyToOne,
  JoinColumn,
  Index
} from 'typeorm';
import { EcommerceProduct } from './ecommerce-product.entity';
import { EcommerceMeasurement } from './measurement.entity';
import { User } from 'src/users/user.entity';

export enum UserProductStatus {
  CART = 'CART',
  ORDERED = 'ORDERED',
}

@Entity('ecommerce_user_products_status')
@Index(
  'uq_cart_user_product_measurement_status',
  ['user_id', 'product_id', 'measurement_id'],
  {
    unique: true,
    where: `"status" = 'CART'`,
  },
)
export class EcommerceUserProductStatus extends BaseTimestampEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  user_id: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column()
  product_id: string;

  @ManyToOne(() => EcommerceProduct, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'product_id' })
  product: EcommerceProduct;

  @Column({ type: 'uuid', nullable: true })
  measurement_id: string;

  @ManyToOne(() => EcommerceMeasurement, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'measurement_id' })
  measurement: EcommerceMeasurement;

  @Column()
  quantity: number;

  @Column()
  payment_file_url: string;

  @Column({
    type: 'enum',
    enum: UserProductStatus,
    default: UserProductStatus.CART,
  })
  status: UserProductStatus;
}
