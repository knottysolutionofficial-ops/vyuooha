import { Icon } from '../components/Icon';
import type { Product } from './stock';

/** The product's photo, or a plain box without one. The name is always beside it. */
export function ProductPicture({ product, size = 44 }: { product: Pick<Product, 'image'>; size?: number }) {
  return (
    <span className="product-picture" style={{ width: size, height: size }}>
      {product.image ? <img src={product.image} alt="" /> : <Icon name="stock" size={size / 2} />}
    </span>
  );
}
