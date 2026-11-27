import React, { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { Product, Kit, CartItem, Screen } from './types';
import { PRODUCT_CATEGORIES, ProductCategory } from './constants';

const WHATSAPP_NUMBER = '5493425521278';

// --- Type Definitions ---
interface AutomaticDiscount {
  percentage: number;
  amount: number;
}
interface AutomaticDiscounts {
  [productId: string]: AutomaticDiscount;
}
type PriceData = Record<string, { barril?: number; kitCompleto: number }>;
type GroupedCartProduct = { product: Product; items: CartItem[]; totalQuantity: number; subtotal: number };

// --- Helper Functions ---
const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', minimumFractionDigits: 0 }).format(amount);

const smartRoundToMarketingPrice = (price: number): number => {
  if (price <= 0) return 0;
  const upperThousand = Math.ceil(price / 1000) * 1000;
  return upperThousand - 10;
};

const calculateItemTotal = (item: CartItem): number => {
  const quantity = Number(item.quantity || 0);
  const price = Number(item.kit.price || 0);

  if (item.kit.hasExtraBarrelSelector && item.kit.pricePerExtraBarrel) {
    const extraBarrelPrice = Number(item.kit.pricePerExtraBarrel || 0);
    return price + (quantity * extraBarrelPrice);
  }
  return price * quantity;
};

const getItemBarrelCount = (item: CartItem): number => {
  const quantity = Number(item.quantity || 0);
  if (item.kit.hasExtraBarrelSelector) {
    return 1 + quantity;
  }
  return quantity;
};

const generateOrderMessage = (cart: CartItem[], discounts: AutomaticDiscounts): string => {
  if (cart.length === 0) return 'Mi pedido está vacío.';

  const header = '*¡Hola! Quisiera hacer el siguiente pedido:*\n\n';
  const subtotal = cart.reduce((sum: number, item: CartItem) => sum + calculateItemTotal(item), 0);
  let totalDiscountAmount = 0;

  const items = cart
    .map((item) => {
      let details = `${item.kit.name} de ${item.product.name}`;
      if (item.product.type === 'combo') {
        // Combos have fixed quantity of 1
      } else if (item.kit.hasExtraBarrelSelector) {
        const recambioCount = Number(item.quantity || 1);
        if (recambioCount > 0) {
          details += ` (con ${recambioCount} barril${recambioCount > 1 ? 'es' : ''} de recambio)`;
        }
      } else {
        details += ` (x${item.quantity})`;
      }
      return `• ${details} - ${formatCurrency(calculateItemTotal(item))}`;
    })
    .join('\n');

  let footer = `\n\n*Total estimado: ${formatCurrency(subtotal)}*\n\n¡Muchas gracias!`;

  if (Object.keys(discounts).length > 0) {
    totalDiscountAmount = Object.values(discounts).reduce((sum: number, d: AutomaticDiscount) => sum + d.amount, 0);
    const total = subtotal - totalDiscountAmount;
    footer = `\n\n*Subtotal:* ${formatCurrency(subtotal)}\n*Ahorro por cantidad:* -${formatCurrency(totalDiscountAmount)}\n\n*Total Final: ${formatCurrency(total)}*\n\n¡Muchas gracias!`;
  }

  return header + items + footer;
};

// --- UI Components ---

const SkeletonLoader: React.FC<{ className?: string }> = ({ className }) => (
  <div className={`bg-gray-200 rounded-md shimmer ${className || ''}`} />
);

const FlyingImage: React.FC<{
  config: { imgSrc: string; startRect: DOMRect };
  targetRef: React.RefObject<HTMLElement | null>;
  onAnimationEnd: () => void;
}> = ({ config, targetRef, onAnimationEnd }) => {
  const [styles, setStyles] = useState<React.CSSProperties>({
    position: 'fixed',
    left: config.startRect.left,
    top: config.startRect.top,
    width: config.startRect.width,
    height: config.startRect.height,
    transition: 'all 1s cubic-bezier(0.5, 0, 0.75, 0)',
    zIndex: 100,
    borderRadius: '0.5rem',
    objectFit: 'cover',
  });

  useEffect(() => {
    const targetRect = targetRef.current?.getBoundingClientRect();
    if (!targetRect) return;

    const timeoutId = setTimeout(() => {
      setStyles(prev => ({
        ...prev,
        left: targetRect.left + targetRect.width / 2,
        top: targetRect.top + targetRect.height / 2,
        width: 0,
        height: 0,
        opacity: 0.5,
        transform: 'rotate(180deg)',
      }));
    }, 10);

    const endTimeoutId = setTimeout(onAnimationEnd, 1000);

    return () => {
      clearTimeout(timeoutId);
      clearTimeout(endTimeoutId);
    };
  }, [targetRef, onAnimationEnd]);

  return <img src={config.imgSrc} alt="Animating item" style={styles} />;
};

const ProductDetail: React.FC<{
  product: Product;
  onAddToCart: (product: Product, kit: Kit, quantity: number, imageElement: HTMLImageElement) => void;
  isLoadingPrices: boolean;
}> = ({ product, onAddToCart, isLoadingPrices }) => {
  const [quantities, setQuantities] = useState<{ [kitId: string]: number }>({});
  const [unlockedAnimation, setUnlockedAnimation] = useState<{ [kitId: string]: boolean }>({});
  const [activeKitId, setActiveKitId] = useState(
    product.kits.find(k => k.name === 'Kit completo')?.id || product.kits[0].id
  );

  const handleQuantityChange = (kitId: string, delta: number) => {
    setQuantities(prev => {
      const kit = product.kits.find(k => k.id === kitId);
      if (!kit) return prev;
      const minQuantity = 1;
      const maxQuantity = 5;
      const current = Number(prev[kitId] ?? 1);
      const newValue = Math.max(minQuantity, Math.min(maxQuantity, current + delta));
      const isExtraBarrelKit = kit.hasExtraBarrelSelector && kit.pricePerExtraBarrel;
      const oldTotalBarrels = isExtraBarrelKit ? 1 + current : current;
      const newTotalBarrels = isExtraBarrelKit ? 1 + newValue : newValue;
      const oldTier = product.discountTiers?.slice().reverse().find(t => oldTotalBarrels >= t.quantity);
      const newTier = product.discountTiers?.slice().reverse().find(t => newTotalBarrels >= t.quantity);
      if (newTier && (!oldTier || newTier.percentage > oldTier.percentage)) {
        setUnlockedAnimation(prevAnim => ({ ...prevAnim, [kitId]: true }));
        setTimeout(() => {
          setUnlockedAnimation(prevAnim => {
            const nextAnim = { ...prevAnim };
            delete nextAnim[kitId];
            return nextAnim;
          });
        }, 1500);
      }
      return { ...prev, [kitId]: newValue };
    });
  };

  const isCombo = product.type === 'combo';

  return (
    <div className="max-w-4xl mx-auto p-4 sm:p-8 animate-fade-in">
      <h1 className="text-2xl sm:text-4xl font-black text-brand-dark-blue text-center mb-6">
        {product.name}
      </h1>

      <div className="flex border-b border-brand-secondary mb-6">
        {product.kits.map(kit => (
          <button
            key={kit.id}
            type="button"
            onClick={() => setActiveKitId(kit.id)}
            className={`flex-1 px-2 py-3 text-xs sm:text-base font-bold transition-all duration-300 border-b-4 ${
              activeKitId === kit.id
                ? 'border-brand-cyan text-brand-cyan'
                : 'border-transparent text-brand-dark-blue/60 hover:text-brand-dark-blue'
            }`}
          >
            {kit.name.replace(' (10L)', '')}
          </button>
        ))}
      </div>

      {product.kits.map((kit) => {
        if (kit.id !== activeKitId) return null;
        const isMostPopular = kit.name === 'Kit completo';
        const isExtraBarrelKit = kit.hasExtraBarrelSelector && kit.pricePerExtraBarrel;
        const quantity = isCombo ? 1 : Number(quantities[kit.id] ?? 1);

        let totalBarrels: number;
        let dynamicPrice: number;
        let recambioCount: number;

        if (isExtraBarrelKit) {
          recambioCount = quantity;
          totalBarrels = 1 + recambioCount;
          dynamicPrice = Number(kit.price) + (recambioCount * Number(kit.pricePerExtraBarrel || 0));
        } else {
          totalBarrels = quantity;
          recambioCount = 0;
          dynamicPrice = Number(kit.price) * quantity;
        }

        const applicableTier = product.discountTiers?.slice().reverse().find(tier => totalBarrels >= tier.quantity);
        let finalPrice = applicableTier ? dynamicPrice * (1 - applicableTier.percentage / 100) : dynamicPrice;
        if (isCombo && applicableTier) {
          finalPrice = smartRoundToMarketingPrice(finalPrice);
        }

        return (
          <div
            key={kit.id}
            className={`bg-white rounded-lg p-6 flex flex-col lg:flex-row lg:gap-8 shadow-xl relative ${
              isMostPopular && !isCombo ? 'border-2 border-brand-cyan' : 'border-2 border-brand-secondary/50'
            }`}
          >
            {isMostPopular && !isExtraBarrelKit && !isCombo && (
              <span className="bg-brand-cyan text-brand-dark-blue text-xs font-black px-3 py-1 rounded-bl-lg rounded-tr-md absolute top-0 right-0">
                MÁS POPULAR
              </span>
            )}

            <div className="lg:w-1/2 mb-4 lg:mb-0">
              <img
                id={`kit-img-${kit.id}`}
                src={kit.imageUrl}
                alt={kit.name}
                className="w-full aspect-square lg:aspect-auto lg:h-full object-cover rounded-md"
              />
            </div>

            <div className="lg:w-1/2 flex flex-col justify-between">
              <div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-brand-dark-blue mb-2">
                  {kit.name}
                </h2>
                <p className="text-brand-dark-blue/80 mb-6">
                  {isExtraBarrelKit
                    ? `El precio incluye el kit completo más ${recambioCount} barril${recambioCount === 1 ? '' : 'es'} de recambio. Total de barriles: ${totalBarrels}.`
                    : kit.description}
                </p>
              </div>

              <div>
                {isLoadingPrices ? (
                  <SkeletonLoader className="h-9 w-40 mb-4" />
                ) : (
                  <div className="mb-4">
                    {applicableTier ? (
                      <>
                        <span className="line-through text-brand-dark-blue/50 text-lg mr-2">
                          {formatCurrency(dynamicPrice)}
                        </span>
                        <p className={`text-3xl font-bold inline ${isCombo ? 'text-green-500' : 'text-brand-dark-blue'}`}>
                          {formatCurrency(finalPrice)}
                        </p>
                      </>
                    ) : (
                      <p className="text-3xl font-bold text-brand-dark-blue">
                        {formatCurrency(finalPrice)}
                      </p>
                    )}
                  </div>
                )}

                {!isCombo && (
                  <div className="flex items-center gap-3 mb-4">
                    <button
                      type="button"
                      onClick={() => handleQuantityChange(kit.id, -1)}
                      disabled={quantity <= 1}
                      className="bg-brand-light-blue text-brand-background rounded-full w-8 h-8 text-base font-bold hover:bg-brand-cyan hover:text-brand-dark-blue flex items-center justify-center transition-transform active:scale-90 disabled:opacity-50"
                    >
                      -
                    </button>
                    <span className="font-bold text-lg text-brand-dark-blue min-w-[1.5rem] text-center">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleQuantityChange(kit.id, 1)}
                      disabled={quantity >= 5}
                      className="bg-brand-light-blue text-brand-background rounded-full w-8 h-8 text-base font-bold hover:bg-brand-cyan hover:text-brand-dark-blue flex items-center justify-center transition-transform active:scale-90 disabled:opacity-50"
                    >
                      +
                    </button>
                  </div>
                )}

                {applicableTier && !isCombo && (
                  <div className={`text-center font-bold text-green-500 my-3 text-lg ${unlockedAnimation[kit.id] ? 'animate-pop' : ''}`}>
                    ¡Estás ahorrando un {applicableTier.percentage}%!
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    const imageElement = document.getElementById(`kit-img-${kit.id}`) as HTMLImageElement | null;
                    if (imageElement && quantity > 0) {
                      onAddToCart(product, kit, quantity, imageElement);
                    }
                  }}
                  className="mt-2 w-full bg-brand-cyan text-brand-dark-blue font-bold py-3 px-4 rounded-lg hover:bg-brand-light-blue hover:text-brand-background transition-all duration-300 text-lg disabled:bg-brand-light-blue/20 disabled:text-brand-secondary disabled:cursor-not-allowed transform active:scale-90"
                >
                  Agregar al pedido
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

const Cart: React.FC<{
  cart: CartItem[];
  discounts: AutomaticDiscounts;
  onBackToProduct: () => void;
  onReset: () => void;
  onRemoveItem: (timestamp: number) => void;
  onUpdateQuantity: (timestamp: number, newQuantity: number) => void;
  onOrderPlaced: () => void;
}> = ({ cart, discounts, onBackToProduct, onReset, onRemoveItem, onUpdateQuantity, onOrderPlaced }) => {
  const orderMessage = useMemo(() => generateOrderMessage(cart, discounts), [cart, discounts]);
  const encodedOrderMessage = useMemo(() => encodeURIComponent(orderMessage), [orderMessage]);

  const handleWhatsAppClick = () => {
    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodedOrderMessage}`, '_blank');
    onOrderPlaced();
  };

  const groupedCart = useMemo(() => {
    return cart.reduce((acc: Record<string, GroupedCartProduct>, item: CartItem) => {
      const productId = item.product.id;
      if (!acc[productId]) {
        acc[productId] = { product: item.product, items: [], totalQuantity: 0, subtotal: 0 };
      }
      acc[productId].items.push(item);
      acc[productId].totalQuantity += getItemBarrelCount(item);
      acc[productId].subtotal += calculateItemTotal(item);
      return acc;
    }, {} as Record<string, GroupedCartProduct>);
  }, [cart]);

  if (cart.length === 0) {
    return (
      <div className="max-w-xl mx-auto p-6 text-center animate-fade-in">
        <h2 className="text-2xl font-black text-brand-dark-blue mb-2">Tu pedido está vacío</h2>
        <p className="text-brand-dark-blue/70 mb-6">Agregá tu kit o barril para empezar.</p>
        <button
          type="button"
          onClick={onBackToProduct}
          className="bg-brand-cyan text-brand-dark-blue font-bold py-3 px-6 rounded-lg"
        >
          Ver Cerveza artesanal
        </button>
      </div>
    );
  }

  const subtotal = Object.keys(groupedCart).reduce((sum: number, productId: string) => sum + groupedCart[productId].subtotal, 0);
  const totalDiscount = Object.keys(discounts).reduce((sum: number, productId: string) => sum + discounts[productId].amount, 0);
  const total = subtotal - totalDiscount;

  return (
    <div className="max-w-2xl mx-auto p-4 sm:p-8 animate-fade-in">
      <h2 className="text-2xl sm:text-3xl font-black text-brand-dark-blue mb-6">Tu Pedido</h2>

      {Object.keys(groupedCart).map((productId: string) => {
        const group = groupedCart[productId];
        const discount = discounts[productId];
        return (
          <div key={productId} className="bg-white rounded-lg p-4 mb-4 shadow border border-brand-secondary/50">
            <h3 className="text-lg font-extrabold text-brand-dark-blue mb-3">{group.product.name}</h3>
            {group.items.map(item => {
              const isCombo = item.product.type === 'combo';
              return (
                <div key={item.timestamp} className="flex items-center justify-between py-2 border-b last:border-b-0">
                  <div>
                    <p className="font-bold text-brand-dark-blue">{item.kit.name}</p>
                    <p className="text-sm text-brand-dark-blue/70">{formatCurrency(calculateItemTotal(item))}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {!isCombo && (
                      <>
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.timestamp, Math.max(1, Number(item.quantity || 1) - 1))}
                          disabled={Number(item.quantity) <= 1}
                          className="bg-brand-light-blue text-brand-background rounded-full w-8 h-8 text-xl font-bold hover:bg-brand-cyan hover:text-brand-dark-blue transition-transform active:scale-90 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          -
                        </button>
                        <span className="font-bold text-brand-dark-blue px-2">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.timestamp, Math.min(5, Number(item.quantity || 0) + 1))}
                          disabled={Number(item.quantity) >= 5}
                          className="bg-brand-light-blue text-brand-background rounded-full w-8 h-8 text-xl font-bold hover:bg-brand-cyan hover:text-brand-dark-blue transition-transform active:scale-90 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          +
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.timestamp)}
                      className="text-red-400 hover:text-red-500 text-3xl font-light ml-2"
                    >
                      ×
                    </button>
                  </div>
                </div>
              );
            })}

            {discount && (
              <p className="text-green-600 font-bold text-sm mt-3">
                ¡Excelente! Estás ahorrando {formatCurrency(discount.amount)} en {group.product.name}.
              </p>
            )}
          </div>
        );
      })}

      <div className="bg-white rounded-lg p-4 mb-6 shadow border border-brand-secondary/50 space-y-2">
        <p className="text-brand-dark-blue">Subtotal: {formatCurrency(subtotal)}</p>
        {totalDiscount > 0 && (
          <p className="text-green-600 font-bold">Ahorro por cantidad: -{formatCurrency(totalDiscount)}</p>
        )}
        <p className="text-xl font-black text-brand-dark-blue">Total: {formatCurrency(total)}</p>
      </div>

      <div className="space-y-3">
        <button
          type="button"
          onClick={handleWhatsAppClick}
          className="w-full bg-green-500 hover:bg-green-600 text-white font-bold py-3 px-4 rounded-lg transition-colors"
        >
          Finalizar y enviar por WhatsApp
        </button>
        <button
          type="button"
          onClick={onBackToProduct}
          className="w-full bg-brand-cyan text-brand-dark-blue font-bold py-3 px-4 rounded-lg"
        >
          ← Seguir viendo Cerveza artesanal
        </button>
        <button
          type="button"
          onClick={onReset}
          className="w-full text-red-500 hover:underline text-sm py-2"
        >
          Vaciar pedido y empezar de nuevo
        </button>
      </div>
    </div>
  );
};

const ConfirmationScreen: React.FC<{
  onReset: () => void;
  lastOrder: { items: CartItem[]; discounts: AutomaticDiscounts };
}> = ({ onReset, lastOrder }) => {
  const subtotal = lastOrder.items.reduce((sum: number, item: CartItem) => sum + calculateItemTotal(item), 0);
  const totalDiscountAmount = Object.keys(lastOrder.discounts).reduce(
    (sum: number, discountKey: string) => sum + lastOrder.discounts[discountKey].amount,
    0
  );
  const total = subtotal - totalDiscountAmount;

  return (
    <div className="max-w-xl mx-auto p-6 text-center animate-fade-in">
      <div className="text-5xl mb-3">🎉</div>
      <h2 className="text-2xl sm:text-3xl font-black text-brand-dark-blue mb-2">
        ¡Pedido generado con éxito!
      </h2>
      <p className="text-brand-dark-blue/80 mb-6">
        Gracias por tu pedido. Nos pondremos en contacto a la brevedad para coordinar la entrega.
      </p>

      {lastOrder.items.length > 0 && (
        <div className="bg-white rounded-lg p-4 mb-6 text-left shadow border border-brand-secondary/50">
          <h3 className="font-extrabold text-brand-dark-blue mb-3">Resumen de tu pedido</h3>
          {lastOrder.items.map(item => (
            <div key={item.timestamp} className="flex justify-between py-1 text-sm">
              <span>
                {item.kit.name} de {item.product.name}{' '}
                {item.product.type !== 'combo' ? `(x${item.quantity})` : ''}
              </span>
              <span className="font-bold">{formatCurrency(calculateItemTotal(item))}</span>
            </div>
          ))}
          <hr className="my-2" />
          <p className="text-sm">Subtotal: {formatCurrency(subtotal)}</p>
          {totalDiscountAmount > 0 && (
            <p className="text-sm text-green-600 font-bold">
              Ahorro por cantidad: -{formatCurrency(totalDiscountAmount)}
            </p>
          )}
          <p className="font-black text-lg mt-1">Total: {formatCurrency(total)}</p>
        </div>
      )}

      <button
        type="button"
        onClick={onReset}
        className="bg-brand-cyan text-brand-dark-blue font-bold py-3 px-6 rounded-lg"
      >
        Hacer un nuevo pedido
      </button>
    </div>
  );
};

// --- Main App Component ---
function App() {
  const [productCategories, setProductCategories] = useState<ProductCategory[]>(PRODUCT_CATEGORIES);
  const allLiveProducts = useMemo(() => productCategories.flatMap(c => c.products), [productCategories]);
  const cervezaProduct = useMemo(
    () => allLiveProducts.find(p => p.id === 'cerveza') || null,
    [allLiveProducts]
  );

  const [screen, setScreen] = useState<Screen>('product' as Screen);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(cervezaProduct);

  useEffect(() => {
    if (cervezaProduct && !selectedProduct) {
      setSelectedProduct(cervezaProduct);
    } else if (cervezaProduct && selectedProduct?.id === 'cerveza') {
      setSelectedProduct(cervezaProduct);
    }
  }, [cervezaProduct, selectedProduct]);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const savedCart = window.localStorage.getItem('barrilesYaCart');
      if (savedCart) {
        const parsedCart = JSON.parse(savedCart);
        if (Array.isArray(parsedCart)) {
          return parsedCart.map((item: any) => ({
            ...item,
            quantity: Number(item.quantity || 0),
          }));
        }
      }
      return [];
    } catch (error) {
      console.error('Could not parse cart from localStorage', error);
      return [];
    }
  });

  const [automaticDiscounts, setAutomaticDiscounts] = useState<AutomaticDiscounts>({});
  const [lastOrderInfo, setLastOrderInfo] = useState<{ items: CartItem[]; discounts: AutomaticDiscounts }>({
    items: [],
    discounts: {},
  });
  const [priceLastUpdated, setPriceLastUpdated] = useState('');
  const [isLoadingPrices, setIsLoadingPrices] = useState(true);
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const [isCartShaking, setIsCartShaking] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [isFeedbackVisible, setIsFeedbackVisible] = useState(false);
  const feedbackTimers = useRef<{ visibility: number | null; clear: number | null }>({
    visibility: null,
    clear: null,
  });
  const cartIconRef = useRef<HTMLDivElement | null>(null);
  const [animationConfig, setAnimationConfig] = useState<{
    active: boolean;
    imgSrc: string | null;
    startRect: DOMRect | null;
  }>({ active: false, imgSrc: null, startRect: null });

  const navigate = useCallback((newScreen: Screen, product: Product | null = null) => {
    const state = { screen: newScreen, selectedProductId: product?.id };
    window.history.pushState(state, '');
    setScreen(newScreen);
    setSelectedProduct(product);
  }, []);

  useEffect(() => {
    window.history.replaceState({ screen: 'product', selectedProductId: 'cerveza' }, '');
    const handlePopState = (event: PopStateEvent) => {
      if (event.state) {
        const { screen: newScreen, selectedProductId } = event.state;
        setScreen(newScreen || ('product' as Screen));
        const product = selectedProductId
          ? allLiveProducts.find(p => p.id === selectedProductId)
          : cervezaProduct;
        setSelectedProduct(product || cervezaProduct);
      } else {
        setScreen('product' as Screen);
        setSelectedProduct(cervezaProduct);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [allLiveProducts, cervezaProduct]);

  useEffect(() => {
    const PRICE_CACHE_KEY = 'barrilesYaPrices';
    const PRICE_TIMESTAMP_KEY = 'barrilesYaPriceTimestamp';
    const GOOGLE_SHEET_URL = 'google.com';

    const updateProductsWithPrices = (prices: PriceData) => {
      const updatedCategories = PRODUCT_CATEGORIES.map(category => ({
        ...category,
        products: category.products.map(product => {
          const productPrices = prices[product.id];
          if (!productPrices) return product;
          const newKits = product.kits.map(kit => {
            let newPrice = kit.price;
            let newExtraBarrelPrice = kit.pricePerExtraBarrel;
            if (product.type === 'combo') {
              if (kit.id.includes('kit-completo') && productPrices.kitCompleto !== undefined) {
                newPrice = productPrices.kitCompleto;
              }
              if (kit.id.includes('solo-barriles') && productPrices.barril !== undefined) {
                newPrice = productPrices.barril;
              }
            } else {
              if (kit.id.includes('solo-barril') && productPrices.barril !== undefined) {
                newPrice = productPrices.barril;
              }
              if (kit.id.includes('kit-completo') && productPrices.kitCompleto !== undefined) {
                newPrice = productPrices.kitCompleto;
              }
              if (
                kit.id.includes('kit-extra') &&
                productPrices.kitCompleto !== undefined &&
                productPrices.barril !== undefined
              ) {
                newPrice = productPrices.kitCompleto;
                newExtraBarrelPrice = productPrices.barril;
              }
            }
            return { ...kit, price: newPrice, pricePerExtraBarrel: newExtraBarrelPrice };
          });
          return { ...product, kits: newKits };
        }),
      }));
      setProductCategories(updatedCategories);
    };

    const fetchPrices = async () => {
      try {
        const cachedPricesRaw = localStorage.getItem(PRICE_CACHE_KEY);
        const cachedTimestamp = localStorage.getItem(PRICE_TIMESTAMP_KEY);
        if (cachedPricesRaw) {
          updateProductsWithPrices(JSON.parse(cachedPricesRaw));
          if (cachedTimestamp) {
            setPriceLastUpdated(cachedTimestamp);
          }
        }
      } catch (e) {
        console.error('Failed to load cached prices', e);
      }

      try {
        const response = await fetch(GOOGLE_SHEET_URL);
        if (!response.ok) throw new Error('Network response was not ok');
        const csvText = await response.text();
        const lines = csvText.trim().split('\n');
        const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
        const productIndex = headers.findIndex(h => h.includes('producto'));
        const barrilPriceIndex = headers.findIndex(h => h.includes('precio barril (ars)'));
        const kitCompletoPriceIndex = headers.findIndex(h => h.includes('precio kit completo (ars)'));
        if (productIndex === -1 || barrilPriceIndex === -1 || kitCompletoPriceIndex === -1) {
          throw new Error('Could not find required columns in CSV');
        }
        const newPrices: PriceData = {};
        for (let i = 1; i < lines.length; i++) {
          const cells = lines[i].split(',');
          const productName = cells[productIndex]?.trim().toLowerCase();
          if (!productName) continue;
          const barrilPriceString = cells[barrilPriceIndex]?.trim();
          const kitCompletoPriceString = cells[kitCompletoPriceIndex]?.trim();
          const barrilPrice = barrilPriceString ? parseInt(barrilPriceString.replace(/\D/g, ''), 10) : NaN;
          const kitCompletoPrice = kitCompletoPriceString ? parseInt(kitCompletoPriceString.replace(/\D/g, ''), 10) : NaN;
          let productId = '';
          if (productName.includes('cerveza') && !productName.includes('+')) productId = 'cerveza';
          else if (productName.includes('fernet') && !productName.includes('+')) productId = 'fernet';
          else if (productName.includes('gin') && !productName.includes('tonic') && !productName.includes('+')) productId = 'gin-tonic';
          else if (productName.includes('gin tonic')) productId = 'gin-tonic';
          else if (productName.includes('ruta 19')) productId = 'ruta-19';
          else if (productName.includes('viento sur')) productId = 'viento-sur';
          else if (productName.includes('sunset club')) productId = 'sunset-club';
          else if (productName.includes('casa tres')) productId = 'casa-tres';

          if (productId) {
            const priceEntry: { barril?: number; kitCompleto: number } = {} as any;
            let hasPrice = false;
            if (!isNaN(kitCompletoPrice)) {
              priceEntry.kitCompleto = kitCompletoPrice;
              hasPrice = true;
            }
            if (!isNaN(barrilPrice)) {
              priceEntry.barril = barrilPrice;
            }
            if (hasPrice) {
              newPrices[productId] = priceEntry;
            }
          }
        }
        if (Object.keys(newPrices).length > 0) {
          updateProductsWithPrices(newPrices);
          const timestamp = new Date().toLocaleString('es-AR', {
            day: 'numeric',
            month: 'long',
            hour: '2-digit',
            minute: '2-digit',
          });
          localStorage.setItem(PRICE_CACHE_KEY, JSON.stringify(newPrices));
          localStorage.setItem(PRICE_TIMESTAMP_KEY, timestamp);
          setPriceLastUpdated(timestamp);
        }
      } catch (error) {
        console.error('Failed to fetch prices from CSV, using cached/default values:', error);
      } finally {
        setIsLoadingPrices(false);
        setIsInitialLoad(false);
      }
    };

    fetchPrices();
  }, []);

  useEffect(() => {
    window.localStorage.setItem('barrilesYaCart', JSON.stringify(cart));
    const newDiscounts: AutomaticDiscounts = {};
    type GroupedProduct = { product: Product; totalBarrelQuantity: number; subtotal: number };
    const groupedByProduct = cart.reduce((acc: Record<string, GroupedProduct>, item: CartItem) => {
      const pid = item.product.id;
      if (!acc[pid]) {
        acc[pid] = { product: item.product, totalBarrelQuantity: 0, subtotal: 0 };
      }
      acc[pid].totalBarrelQuantity += getItemBarrelCount(item);
      acc[pid].subtotal += calculateItemTotal(item);
      return acc;
    }, {} as Record<string, GroupedProduct>);

    for (const productId in groupedByProduct) {
      const group = groupedByProduct[productId];
      const liveProduct = allLiveProducts.find(p => p.id === productId);
      const tiers = liveProduct?.discountTiers || [];
      const applicableTier = tiers
        .slice()
        .sort((a, b) => b.quantity - a.quantity)
        .find(tier => group.totalBarrelQuantity >= tier.quantity);
      if (applicableTier) {
        newDiscounts[productId] = {
          percentage: applicableTier.percentage,
          amount: (group.subtotal * applicableTier.percentage) / 100,
        };
      }
    }
    setAutomaticDiscounts(newDiscounts);
  }, [cart, allLiveProducts]);

  useEffect(() => {
    if (cart.length < 2 || allLiveProducts.length === 0) return;
    const sortedCombos = allLiveProducts
      .filter(p => p.type === 'combo' && p.comboComponents && p.comboComponents.length > 0)
      .sort((a, b) => (b.comboComponents?.length ?? 0) - (a.comboComponents?.length ?? 0));
    const availableKits = new Map<string, number[]>();
    cart.forEach(item => {
      if (item.product.type === 'individual' && item.kit.id.includes('kit-completo')) {
        const virtualTimestamps = Array.from({ length: item.quantity }, (_, i) => item.timestamp + i * 0.01);
        availableKits.set(item.product.id, virtualTimestamps);
      }
    });

    const combosToAdd: CartItem[] = [];
    const consumedVirtualTimestamps = new Set<number>();
    for (const comboDef of sortedCombos) {
      const required = comboDef.comboComponents!;
      while (true) {
        const foundTimestamps: number[] = [];
        let canMakeCombo = true;
        for (const compId of required) {
          const availableTimestamps = availableKits.get(compId) || [];
          const nextAvailableTs = availableTimestamps.find(ts => !consumedVirtualTimestamps.has(ts));
          if (nextAvailableTs !== undefined) {
            foundTimestamps.push(nextAvailableTs);
          } else {
            canMakeCombo = false;
            break;
          }
        }
        if (canMakeCombo) {
          foundTimestamps.forEach(ts => consumedVirtualTimestamps.add(ts));
          const comboKit = comboDef.kits.find(k => k.id.includes('kit-completo'));
          if (comboKit) {
            combosToAdd.push({
              product: comboDef,
              kit: comboKit,
              quantity: 1,
              timestamp: Date.now() + Math.random(),
            });
          }
        } else {
          break;
        }
      }
    }

    if (combosToAdd.length > 0) {
      let newCart = [...cart];
      const consumedOriginalItems = new Map<number, number>();
      consumedVirtualTimestamps.forEach(vts => {
        const originalTs = Math.floor(vts);
        consumedOriginalItems.set(originalTs, (consumedOriginalItems.get(originalTs) || 0) + 1);
      });
      newCart = newCart
        .map(item => {
          const consumedCount = consumedOriginalItems.get(item.timestamp);
          if (consumedCount) {
            return { ...item, quantity: item.quantity - consumedCount };
          }
          return item;
        })
        .filter(item => item.quantity > 0);
      newCart.push(...combosToAdd);

      const oldCartSignature = cart.map(i => `${i.kit.id}x${i.quantity}`).sort().join(',');
      const newCartSignature = newCart.map(i => `${i.kit.id}x${i.quantity}`).sort().join(',');
      if (oldCartSignature !== newCartSignature) {
        setCart(newCart);
        setFeedbackMessage('¡Combo detectado! Tu pedido fue actualizado con el mejor precio.');
      }
    }
  }, [cart, allLiveProducts]);

  const handleUpdateCartQuantity = useCallback((timestamp: number, newQuantity: number) => {
    setCart(prevCart =>
      prevCart.map(item => (item.timestamp === timestamp ? { ...item, quantity: newQuantity } : item))
    );
  }, []);

  const showFeedback = (message: string) => {
    if (feedbackTimers.current.visibility) clearTimeout(feedbackTimers.current.visibility);
    if (feedbackTimers.current.clear) clearTimeout(feedbackTimers.current.clear);
    setFeedbackMessage(message);
    setIsFeedbackVisible(true);
    feedbackTimers.current.visibility = window.setTimeout(() => {
      setIsFeedbackVisible(false);
    }, 2700);
    feedbackTimers.current.clear = window.setTimeout(() => {
      setFeedbackMessage('');
    }, 3000);
  };

  const handleAddToCart = useCallback(
    (product: Product, kit: Kit, quantity: number, imageElement: HTMLImageElement) => {
      const startRect = imageElement.getBoundingClientRect();
      setAnimationConfig({ active: true, imgSrc: imageElement.src, startRect });
      setTimeout(() => {
        const isCombo = product.type === 'combo';
        const existingItem = cart.find(item => item.kit.id === kit.id);
        if (isCombo) {
          if (existingItem) {
            showFeedback('Este combo ya está en tu pedido.');
            setIsCartShaking(true);
            setTimeout(() => setIsCartShaking(false), 820);
          } else {
            const newItem: CartItem = { product, kit, quantity: 1, timestamp: Date.now() };
            setCart(prev => [...prev, newItem]);
            showFeedback('¡Combo agregado!');
          }
          return;
        }
        if (existingItem) {
          const newQuantity = existingItem.quantity + quantity;
          handleUpdateCartQuantity(existingItem.timestamp, newQuantity);
        } else {
          const newItem: CartItem = { product, kit, quantity, timestamp: Date.now() };
          setCart(prevCart => [...prevCart, newItem]);
        }
        showFeedback('¡Agregado al pedido!');
      }, 100);
    },
    [cart, handleUpdateCartQuantity]
  );

  const handleRemoveFromCart = useCallback((timestamp: number) => {
    setCart(prevCart => prevCart.filter(item => item.timestamp !== timestamp));
  }, []);

  const handleOrderPlaced = useCallback(() => {
    setLastOrderInfo({ items: [...cart], discounts: automaticDiscounts });
    setCart([]);
    navigate('confirmation' as Screen);
  }, [cart, automaticDiscounts, navigate]);

  const goToCerveza = useCallback(() => {
    navigate('product' as Screen, cervezaProduct);
  }, [navigate, cervezaProduct]);

  const goToCart = useCallback(() => {
    navigate('cart' as Screen);
  }, [navigate]);

  const resetOrder = useCallback(() => {
    setLastOrderInfo({ items: [], discounts: {} });
    setCart([]);
    navigate('product' as Screen, cervezaProduct);
  }, [navigate, cervezaProduct]);

  const activeProduct = selectedProduct || cervezaProduct;

  const renderScreen = () => {
    switch (screen as string) {
      case 'cart':
        return (
          <Cart
            cart={cart}
            discounts={automaticDiscounts}
            onBackToProduct={goToCerveza}
            onReset={resetOrder}
            onRemoveItem={handleRemoveFromCart}
            onUpdateQuantity={handleUpdateCartQuantity}
            onOrderPlaced={handleOrderPlaced}
          />
        );
      case 'confirmation':
        return <ConfirmationScreen onReset={resetOrder} lastOrder={lastOrderInfo} />;
      case 'product':
      default:
        return activeProduct ? (
          <ProductDetail
            product={activeProduct}
            onAddToCart={handleAddToCart}
            isLoadingPrices={isLoadingPrices}
          />
        ) : null;
    }
  };

  const cartItemCount = cart.length;

  return (
    <div className="min-h-screen flex flex-col bg-brand-background text-brand-dark-blue">
      {animationConfig.active && animationConfig.imgSrc && animationConfig.startRect && (
        <FlyingImage
          config={{ imgSrc: animationConfig.imgSrc, startRect: animationConfig.startRect }}
          targetRef={cartIconRef}
          onAnimationEnd={() => {
            setAnimationConfig({ active: false, imgSrc: null, startRect: null });
            setIsCartShaking(true);
            setTimeout(() => setIsCartShaking(false), 820);
          }}
        />
      )}

      <header className="bg-brand-dark-blue text-white px-4 sm:px-8 py-3 flex items-center justify-between shadow">
        <button
          type="button"
          onClick={goToCerveza}
          className="font-black text-xl tracking-wider uppercase"
        >
          PUMP
        </button>

        <div className="flex items-center gap-4">
          <div
            ref={cartIconRef}
            onClick={goToCart}
            className={`relative cursor-pointer p-2 ${isCartShaking ? 'animate-shake' : ''}`}
          >
            <span className="text-lg">🛒</span>
            {cartItemCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-brand-cyan text-brand-dark-blue text-xs font-black rounded-full w-5 h-5 flex items-center justify-center">
                {cartItemCount}
              </span>
            )}
          </div>
        </div>
      </header>

      <main className="flex-grow">
        {isInitialLoad ? (
          <div className="text-center py-16 px-4">
            <p className="font-bold text-lg">Buscando las mejores promos...</p>
            <p className="text-sm opacity-75">Un momento, por favor.</p>
          </div>
        ) : (
          renderScreen()
        )}
      </main>

      <footer className="text-center py-6 px-4 text-xs text-brand-dark-blue/60 space-y-1">
        <p>© {new Date().getFullYear()} BarrilesYA!. Todos los derechos reservados.</p>
        {priceLastUpdated && <p>Precios actualizados por última vez: {priceLastUpdated}</p>}
      </footer>

      {feedbackMessage && (
        <div
          className={`fixed top-8 left-1/2 -translate-x-1/2 bg-green-500 text-white py-3 px-6 rounded-lg shadow-lg z-50 transition-all duration-300 ${
            isFeedbackVisible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-5'
          }`}
        >
          {feedbackMessage}
        </div>
      )}
    </div>
  );
}

export default App;
