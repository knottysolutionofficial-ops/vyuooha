import { useState } from 'react';
import { CheckboxField } from '../components/CheckboxField';
import { Button } from '../components/Button';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import { can } from '../auth/access';
import { useSignedInUser } from '../auth/AuthContext';
import { useNotify } from '../layout/NoticeContext';
import type { Branch } from '../types/lead';
import { toIsoDate } from '../utils/dates';
import { amountFrom } from './lines';
import { smallPicture } from './picture';
import { ProductPicture } from './ProductPicture';
import { fullName, skuOf, USED_BY, type Product, type UsedBy } from './stock';
import { newId, useStock } from './StockContext';
import { StockDialog } from './StockDialog';

interface ProductDialogProps {
  product?: Product;
  branch: Branch;
  onClose: () => void;
}

const sizesIn = (text: string) => [...new Set(text.split(',').map((size) => size.trim()).filter(Boolean))];

/** Adds a product, several sizes of it at once, or changes one. */
export function ProductDialog({ product, branch, onClose }: ProductDialogProps) {
  const { products, entries, saveProducts, deleteProduct, saveEntry } = useStock();
  const me = useSignedInUser();
  const notify = useNotify();
  const [name, setName] = useState(product?.name ?? '');
  const [size, setSize] = useState(product?.size ?? '');
  const [sku, setSku] = useState(product?.sku ?? '');
  const [category, setCategory] = useState(product?.category ?? '');
  const [unit, setUnit] = useState(product?.unit ?? 'piece');
  const [packSize, setPackSize] = useState(product?.packSize ? String(product.packSize) : '');
  const [lowAt, setLowAt] = useState(String(product?.lowAt ?? ''));
  const [usedBy, setUsedBy] = useState<UsedBy>(product?.usedBy ?? 'Artists');
  const [reusable, setReusable] = useState(product?.reusable ?? false);
  const [active, setActive] = useState(product?.active ?? true);
  const [count, setCount] = useState('');
  const [image, setImage] = useState(product?.image ?? null);
  const [imageError, setImageError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const sizes = product ? [size.trim()] : sizesIn(size).length > 0 ? sizesIn(size) : [''];
  const wanted = sizes.map((item) => fullName({ name: name.trim(), size: item }));
  const taken = wanted.find((item) =>
    products.some((other) => other.id !== product?.id && fullName(other).toLowerCase() === item.toLowerCase()),
  );
  const pack = packSize.trim() ? amountFrom(packSize) : null;
  const low = lowAt.trim() ? amountFrom(lowAt) : 0;
  const first = count.trim() ? amountFrom(count) : undefined;
  const errors = {
    name: !name.trim() ? 'Enter the product name' : taken ? `${taken} is already in the list` : undefined,
    category: category.trim() ? undefined : 'Enter a group, such as Needles',
    unit: unit.trim() ? undefined : 'Enter what you count, such as piece',
    packSize: packSize.trim() && !pack ? 'Enter a number' : undefined,
    lowAt: low === null ? 'Enter a number' : undefined,
    count: first === null ? 'Enter a number' : undefined,
  };
  const shown = (error: string | undefined) => (submitted ? error : undefined);
  const used = product && entries.some(({ lines }) => lines.some(({ productId }) => productId === product.id));
  const known = (pick: (item: Product) => string) => [...new Set(products.map(pick))].sort();

  const choosePicture = async (file: File | undefined) => {
    if (!file) return;
    try {
      setImage(await smallPicture(file));
      setImageError('');
    } catch {
      setImageError('This picture cannot be opened. Try a JPG or PNG photo.');
    }
  };

  const save = () => {
    setSubmitted(true);
    if (Object.values(errors).some(Boolean) || low === null) return;
    const saved = sizes.map((item): Product => ({
      id: product?.id ?? newId(),
      name: name.trim(),
      size: item,
      ...(sku.trim() ? { sku: sku.trim().toUpperCase() } : {}),
      category: category.trim(),
      unit: unit.trim().toLowerCase(),
      packSize: pack,
      usedBy,
      reusable,
      lowAt: low,
      image,
      active,
    }));
    try {
      const undoProducts = saveProducts(saved);
      const undoCount =
        typeof first === 'number'
          ? saveEntry({
              id: newId(),
              kind: 'Count',
              date: toIsoDate(new Date()),
              at: new Date().toISOString(),
              branch,
              by: me.name,
              lines: saved.map(({ id }) => ({ productId: id, quantity: first })),
              note: 'First count',
            })
          : undefined;
      notify(
        product ? `${wanted[0]} saved.` : saved.length > 1 ? `${saved.length} products added.` : `${wanted[0]} added.`,
        () => {
          undoCount?.();
          undoProducts();
        },
      );
      onClose();
    } catch {
      setImageError('There is no space left in this browser. Save without the photo, or remove photos of other products.');
    }
  };

  return (
    <StockDialog
      title={product ? `Edit ${fullName(product)}` : 'Add an item'}
      saveLabel={product ? 'Save product' : sizes.length > 1 ? `Add ${sizes.length} items` : 'Add item'}
      onSave={save}
      onClose={onClose}
    >
      <div className="picture-field">
        <ProductPicture product={{ image }} size={88} />
        <div>
          <label className="button button-secondary button-small picture-button">
            {image ? 'Change photo' : 'Add a photo'}
            <input
              type="file"
              accept="image/*"
              aria-label="Product photo"
              onChange={(event) => void choosePicture(event.target.files?.[0])}
            />
          </label>
          {image && (
            <button type="button" className="text-button" onClick={() => setImage(null)}>
              Remove photo
            </button>
          )}
          {imageError && (
            <p className="field-error" role="alert">
              {imageError}
            </p>
          )}
        </div>
      </div>
      <div className="stock-fields">
        <TextField
          label="Product name"
          required
          value={name}
          onChange={(event) => setName(event.target.value)}
          error={shown(errors.name)}
          hint={product ? undefined : 'Such as Needle'}
        />
        <TextField
          label={product ? 'Size or colour' : 'Sizes or colours'}
          value={size}
          onChange={(event) => setSize(event.target.value)}
          hint={product ? 'Leave empty when there is only one' : 'With commas: 3RS, 5RL. Each gets its own stock'}
        />
        <TextField
          label="Group"
          required
          list="stock-groups"
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          error={shown(errors.category)}
          hint="Choose one or type a new one"
        />
        <TextField
          label="Count in"
          required
          list="stock-units"
          value={unit}
          onChange={(event) => setUnit(event.target.value)}
          error={shown(errors.unit)}
          hint="piece, bottle, roll, pair"
        />
        <TextField
          label="How many in a full box"
          inputMode="numeric"
          value={packSize}
          onChange={(event) => setPackSize(event.target.value)}
          error={shown(errors.packSize)}
          hint="Only if you buy it in boxes"
        />
        <TextField
          label="Warn when this many are left"
          inputMode="decimal"
          value={lowAt}
          onChange={(event) => setLowAt(event.target.value)}
          error={shown(errors.lowAt)}
          hint="It then shows in To buy"
        />
        <SelectField
          label="Used for"
          options={USED_BY}
          value={usedBy}
          onChange={(event) => setUsedBy(USED_BY.find((item) => item === event.target.value) ?? 'Artists')}
        />
        {product && (
          <TextField
            label="SKU"
            value={sku}
            onChange={(event) => setSku(event.target.value)}
            hint={`Your own code. Empty gives ${skuOf({ name, size })}`}
          />
        )}
        {!product && (
          <TextField
            label={sizes.length > 1 ? `In stock now, of each, ${branch}` : `In stock now, ${branch}`}
            inputMode="decimal"
            value={count}
            onChange={(event) => setCount(event.target.value)}
            error={shown(errors.count)}
            hint={can(me, 'manage') ? 'You can also count later' : 'Count it now. Later only the manager or MD corrects it'}
          />
        )}
      </div>
      <datalist id="stock-groups">
        {known((item) => item.category).map((item) => <option key={item} value={item} />)}
      </datalist>
      <datalist id="stock-units">
        {known((item) => item.unit).map((item) => <option key={item} value={item} />)}
      </datalist>
      <div className="stock-checks">
        <CheckboxField
          label="Used again and again, such as a machine or scissor"
          checked={reusable}
          onChange={(event) => setReusable(event.target.checked)}
        />
        {product && (
          <CheckboxField
            label="Still in use. Without this it is hidden, but its history stays"
            checked={active}
            onChange={(event) => setActive(event.target.checked)}
          />
        )}
      </div>
      {product && !used && (
        <div>
          <Button
            className="button-secondary button-small"
            onClick={() => {
              notify(`${fullName(product)} deleted.`, deleteProduct(product.id));
              onClose();
            }}
          >
            Delete this product
          </Button>
        </div>
      )}
    </StockDialog>
  );
}
