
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

const calculateItemTotal = (item: CartItem): number => {
  const quantity = Number(item.quantity || 0);
  const price = Number(item.kit.price || 0);

  if (item.kit.hasExtraBarrelSelector && item.kit.pricePerExtraBarrel) {
    const extraBarrelPrice = Number(item.kit.pricePerExtraBarrel || 0);
    // For this kit, quantity = number of EXTRA barrels.
    // The total price is the base kit price plus the price of all extra barrels.
    return price + (quantity * extraBarrelPrice);
  }
  // For other kits, quantity = number of items.
  return price * quantity;
};

const getItemBarrelCount = (item: CartItem): number => {
    const quantity = Number(item.quantity || 0);
    if (item.kit.hasExtraBarrelSelector) {
        // 1 base barrel + N extra barrels
        return 1 + quantity;
    }
    // For other kits, 1 item = 1 barrel
    return quantity;
}


const generateOrderMessage = (cart: CartItem[], discounts: AutomaticDiscounts): string => {
  if (cart.length === 0) return 'Mi pedido está vacío.';

  const header = '*¡Hola! Quisiera hacer el siguiente pedido:*\n\n';
  const subtotal = cart.reduce((sum: number, item: CartItem) => sum + calculateItemTotal(item), 0);
  let totalDiscountAmount = 0;

  const items = cart
    .map((item) => {
      let details = `${item.kit.name} de ${item.product.name}`;
      if (item.product.type === 'combo') {
          // Combos have fixed quantity of 1, no need to show quantity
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
    <div className={`bg-[#040f43]/10 shimmer ${className}`} />
);

const ProductImage: React.FC<{
    id?: string;
    src: string;
    alt: string;
    className?: string;
}> = ({ id, src, alt, className = '' }) => {
    const [hasError, setHasError] = useState(false);

    useEffect(() => {
        setHasError(false);
    }, [src]);

    if (hasError) {
        return (
            <div className={`w-full h-full bg-[#efede8] flex flex-col items-center justify-center p-6 text-center text-[#040f43]/60 ${className}`}>
                <svg xmlns="http://www.w3.org/2000/svg" className="w-12 h-12 mb-3 stroke-[#040f43]/40" fill="none" viewBox="0 0 24 24" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 3h12M6 21h12M7 3v18M17 3v18M7 9h10M7 15h10" />
                </svg>
                <span className="font-mono text-xs uppercase tracking-[0.1em]">{alt}</span>
            </div>
        );
    }

    return (
        <img
            id={id}
            src={src}
            alt={alt}
            referrerPolicy="no-referrer"
            onError={() => setHasError(true)}
            className={className}
        />
    );
};

const BeerConfiguratorSkeleton: React.FC = () => (
    <div className="max-w-[1200px] mx-auto">
        <div className="grid grid-cols-3 border border-[#040f43]/10 mb-8 sm:mb-12 bg-white">
            <div className="py-5 px-4 border-r border-[#040f43]/10"><SkeletonLoader className="h-4 w-24 mx-auto" /></div>
            <div className="py-5 px-4 border-r border-[#040f43]/10"><SkeletonLoader className="h-4 w-32 mx-auto" /></div>
            <div className="py-5 px-4"><SkeletonLoader className="h-4 w-24 mx-auto" /></div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.2fr] bg-white border-[1.5px] border-[#040f43]">
            <SkeletonLoader className="w-full aspect-square" />
            <div className="p-6 sm:p-12 flex flex-col justify-between space-y-6">
                <div className="space-y-4">
                    <SkeletonLoader className="h-10 w-2/3" />
                    <SkeletonLoader className="h-5 w-full" />
                    <SkeletonLoader className="h-4 w-1/2" />
                </div>
                <div className="space-y-6 pt-4">
                    <div className="flex justify-between items-center">
                        <SkeletonLoader className="h-10 w-36" />
                        <SkeletonLoader className="h-11 w-32" />
                    </div>
                    <SkeletonLoader className="h-14 w-full" />
                </div>
            </div>
        </div>
    </div>
);


const FlyingImage: React.FC<{
    config: { imgSrc: string; startRect: DOMRect };
    targetRef: React.RefObject<HTMLElement>;
    onAnimationEnd: () => void;
}> = ({ config, targetRef, onAnimationEnd }) => {
    const [styles, setStyles] = useState<React.CSSProperties>({
        position: 'fixed',
        left: config.startRect.left,
        top: config.startRect.top,
        width: config.startRect.width,
        height: config.startRect.height,
        transition: 'all 0.8s cubic-bezier(0.16, 1, 0.3, 1)',
        zIndex: 100,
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

        const animationDuration = 1000;
        const endTimeoutId = setTimeout(onAnimationEnd, animationDuration);

        return () => {
            clearTimeout(timeoutId);
            clearTimeout(endTimeoutId);
        };
    }, [targetRef, onAnimationEnd]);

    return <img src={config.imgSrc} alt="Animating item" style={styles} />;
};



const DiscountProgressBar: React.FC<{
    product: Product;
    currentQuantity: number;
}> = ({ product, currentQuantity }) => {
    if (!product.discountTiers || product.discountTiers.length === 0) return null;

    const tiers = [...product.discountTiers].sort((a, b) => a.quantity - b.quantity);
    const maxTier = tiers[tiers.length - 1];

    if (currentQuantity >= maxTier.quantity) {
        return (
            <div className="h-10 flex items-center justify-center mt-2 border border-emerald-700/20 bg-emerald-50 px-3">
                <p className="font-mono text-xs uppercase tracking-[0.06em] text-emerald-800 font-bold">Descuento máximo aplicado</p>
            </div>
        );
    }
    
    const nextTier = tiers.find(t => currentQuantity < t.quantity);

    if (!nextTier) {
         return (
            <div className="h-10 flex items-center justify-center mt-2 border border-emerald-700/20 bg-emerald-50 px-3">
                <p className="font-mono text-xs uppercase tracking-[0.06em] text-emerald-800 font-bold">Descuento máximo aplicado</p>
            </div>
        );
    }

    const progress = (currentQuantity / maxTier.quantity) * 100;
    const itemsNeeded = nextTier.quantity - currentQuantity;

    return (
        <div className="mt-2">
             <p className="font-mono text-[0.7rem] uppercase tracking-[0.06em] text-[#040f43]/70 mb-1.5">
                Agregá {itemsNeeded} más para un {nextTier.percentage}% de descuento
            </p>
            <div className="w-full bg-[#040f43]/10 h-1.5">
                <div 
                    className="bg-[#28aae2] h-1.5 transition-all duration-300" 
                    style={{ width: `${progress}%` }}
                ></div>
            </div>
        </div>
    );
};


const BeerConfigurator: React.FC<{ 
    product: Product; 
    onAddToCart: (product: Product, kit: Kit, quantity: number, imageElement: HTMLImageElement) => void; 
    isLoadingPrices: boolean;
}> = ({ product, onAddToCart, isLoadingPrices }) => {
  const [quantities, setQuantities] = useState<{ [kitId: string]: number }>({});
  const [unlockedAnimation, setUnlockedAnimation] = useState<{ [kitId: string]: boolean }>({});
  const [activeKitId, setActiveKitId] = useState<string>(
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

  return (
    <div className="animate-fade-in">
      <section className="text-center mb-8 sm:mb-16">
        <h1 className="font-display font-extrabold text-[clamp(1.65rem,6.8vw,5.5rem)] leading-[0.95] sm:leading-[0.88] tracking-[-0.03em] sm:tracking-[-0.05em] uppercase text-[#040f43] mb-4 sm:mb-6 text-balance break-words">
          Hecho para compartir
        </h1>
        <p className="text-base sm:text-[1.1rem] text-[#040f43]/60 max-w-[600px] mx-auto leading-[1.6]">
          Elegí tu kit, sumá barriles de recambio si necesitás y armá tu pedido en segundos.
        </p>
      </section>

      <div className="grid grid-cols-3 border border-[#040f43]/10 mb-6 sm:mb-12 bg-white">
        {product.kits.map((kit, index) => {
          const isActive = activeKitId === kit.id;
          return (
            <button 
              key={kit.id}
              onClick={() => setActiveKitId(kit.id)}
              className={`min-w-0 py-3.5 sm:py-5 px-1.5 sm:px-4 font-mono text-[0.625rem] sm:text-xs uppercase tracking-[0.04em] sm:tracking-[0.1em] transition-colors duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28aae2] focus-visible:ring-inset ${
                index < product.kits.length - 1 ? 'border-r border-[#040f43]/10' : ''
              } ${
                isActive
                  ? 'bg-[#040f43] text-white font-bold'
                  : 'bg-white text-[#040f43]/50 hover:text-[#040f43] hover:bg-[#040f43]/[0.03]'
              }`}
            >
              <span className="block truncate">{kit.name.replace(' (10L)', '')}</span>
            </button>
          );
        })}
      </div>

      <div>
        {product.kits.map((kit) => {
          if (kit.id !== activeKitId) return null;

          const isMostPopular = kit.name === 'Kit completo';
          const isExtraBarrelKit = kit.hasExtraBarrelSelector && kit.pricePerExtraBarrel;
          
          const quantity = Number(quantities[kit.id] ?? 1);
          
          let totalBarrels, dynamicPrice, recambioCount;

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
          const finalPrice = applicableTier ? dynamicPrice * (1 - applicableTier.percentage / 100) : dynamicPrice;

          return (
            <article key={kit.id} className="grid grid-cols-1 lg:grid-cols-[1fr_1.2fr] bg-white border-[1.5px] border-[#040f43] relative animate-fade-in">
              {isMostPopular && !isExtraBarrelKit && (
                <div className="absolute -top-px -right-px bg-[#28aae2] text-[#040f43] px-4 py-2 font-mono text-[0.65rem] font-bold tracking-[0.1em] uppercase z-10">
                  MÁS POPULAR
                </div>
              )}

              {/* --- Left Column: Image --- */}
              <div className="min-w-0 aspect-square bg-[#eee] overflow-hidden border-b-[1.5px] lg:border-b-0 lg:border-r-[1.5px] border-[#040f43]">
                  <ProductImage
                      id={`kit-img-${kit.id}`}
                      src={kit.imageUrl}
                      alt={kit.name}
                      className="w-full h-full object-cover"
                  />
              </div>

              {/* --- Right Column: Details & Actions --- */}
              <div className="min-w-0 p-6 sm:p-10 lg:p-12 flex flex-col justify-between">
                  <div>
                      <h2 className="font-display font-extrabold text-2xl sm:text-4xl lg:text-5xl tracking-[-0.02em] leading-tight lg:leading-none text-[#040f43] mb-3 sm:mb-4 lg:pr-24 break-words">
                          {kit.name}
                      </h2>
                      <p className="text-base text-[#040f43]/80 mb-2 leading-relaxed">
                         {isExtraBarrelKit 
                              ? `El precio incluye el kit completo más ${recambioCount} barril${recambioCount === 1 ? '' : 'es'} de recambio. Total de barriles: ${totalBarrels}.`
                              : kit.description
                          }
                      </p>
                      {kit.yieldInfo && (
                          <p className="font-mono text-xs text-[#040f43]/50">
                              {kit.yieldInfo}
                          </p>
                      )}
                  </div>

                  {/* Bottom Section: Controls */}
                  <div className="mt-8 flex flex-col gap-6">
                      <div className="flex justify-between items-center gap-4 flex-wrap sm:flex-nowrap">
                          {isLoadingPrices ? (
                              <div className="flex flex-col justify-center h-12">
                                  <SkeletonLoader className="h-10 w-36" />
                              </div>
                          ) : (
                              <div className="text-left">
                                  {applicableTier ? (
                                      <>
                                          <p className="font-mono text-base text-[#040f43]/40 line-through tabular-nums">{formatCurrency(dynamicPrice)}</p>
                                          <p className="font-mono text-3xl sm:text-[2.5rem] font-bold text-[#040f43] leading-none tabular-nums">{formatCurrency(finalPrice)}</p>
                                      </>
                                  ) : (
                                      <p className="font-mono text-3xl sm:text-[2.5rem] font-bold text-[#040f43] leading-none tabular-nums">{formatCurrency(finalPrice)}</p>
                                  )}
                              </div>
                          )}
                          <div className="flex items-center border border-[#040f43] bg-white shrink-0">
                              <button
                                  type="button"
                                  aria-label="Disminuir cantidad"
                                  onClick={() => handleQuantityChange(kit.id, -1)}
                                  disabled={quantity <= 1}
                                  className="w-11 h-11 bg-white font-mono text-lg text-[#040f43] hover:bg-[#040f43]/5 flex items-center justify-center transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                              >-</button>
                              <span className="w-11 text-center font-mono font-bold text-base text-[#040f43] tabular-nums border-x border-[#040f43]/15 h-11 flex items-center justify-center">
                                  {quantity}
                              </span>
                              <button
                                  type="button"
                                  aria-label="Aumentar cantidad"
                                  onClick={() => handleQuantityChange(kit.id, 1)}
                                  disabled={quantity >= 5}
                                  className="w-11 h-11 bg-white font-mono text-lg text-[#040f43] hover:bg-[#040f43]/5 flex items-center justify-center transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                              >+</button>
                          </div>
                      </div>

                      <DiscountProgressBar product={product} currentQuantity={totalBarrels} />
                      
                      {applicableTier && (
                          <div className={`text-center font-mono text-xs uppercase tracking-[0.08em] font-bold text-emerald-700 ${unlockedAnimation[kit.id] ? 'animate-pop' : ''}`}>
                              Estás ahorrando un {applicableTier.percentage}%
                          </div>
                      )}

                      <button
                          type="button"
                          onClick={() => {
                              const imageElement = document.getElementById(`kit-img-${kit.id}`) as HTMLImageElement;
                              if (imageElement && quantity > 0) {
                                  onAddToCart(product, kit, quantity, imageElement);
                              }
                          }}
                          className="w-full bg-[#040f43] text-white py-4 sm:py-5 px-6 font-mono text-xs sm:text-sm uppercase font-bold tracking-[0.1em] hover:bg-[#28aae2] hover:text-[#040f43] transition-colors duration-200 cursor-pointer active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28aae2]"
                      >
                          Agregar al pedido
                      </button>
                  </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};

const OrderActions: React.FC<{ orderMessage: string, onAction?: () => void }> = ({ orderMessage, onAction }) => {
    const [copyStatus, setCopyStatus] = useState('');
    const encodedOrderMessage = useMemo(() => encodeURIComponent(orderMessage), [orderMessage]);

    const handleAction = (action: () => void | Promise<void>) => {
        action();
        if (onAction) onAction();
    };

    const handleWhatsApp = () => handleAction(() => { window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodedOrderMessage}`, '_blank'); });
    const handleCopy = async () => handleAction(async () => {
        try { 
            await navigator.clipboard.writeText(orderMessage); 
            setCopyStatus('¡Copiado!');
            setTimeout(() => setCopyStatus(''), 2000);
        } catch (err) { 
            setCopyStatus('Error al copiar');
            setTimeout(() => setCopyStatus(''), 2000);
        }
    });
    const handleShare = async () => handleAction(async () => {
        if (navigator.share) {
            try { await navigator.share({ title: 'Mi Pedido de BarrilesYA!', text: orderMessage }); } 
            catch (error) { console.error('Error sharing:', error); }
        } else {
            handleCopy();
        }
    });

    return (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <button onClick={handleWhatsApp} className="bg-emerald-600 text-white font-mono text-xs uppercase tracking-[0.08em] font-bold py-4 px-4 hover:bg-emerald-700 transition-colors duration-200 cursor-pointer whitespace-nowrap">Enviar por WhatsApp</button>
            <button onClick={handleCopy} className="bg-[#040f43] text-white font-mono text-xs uppercase tracking-[0.08em] font-bold py-4 px-4 hover:bg-[#28aae2] hover:text-[#040f43] transition-colors duration-200 cursor-pointer whitespace-nowrap">{copyStatus || 'Copiar Pedido'}</button>
            <button onClick={handleShare} className="border-[1.5px] border-[#040f43] bg-white text-[#040f43] font-mono text-xs uppercase tracking-[0.08em] font-bold py-4 px-4 hover:bg-[#040f43] hover:text-white transition-colors duration-200 cursor-pointer whitespace-nowrap">Compartir</button>
        </div>
    );
};


const Cart: React.FC<{ 
    cart: CartItem[];
    discounts: AutomaticDiscounts;
    onBack: () => void; 
    onReset: () => void; 
    onRemoveItem: (timestamp: number) => void; 
    onUpdateQuantity: (timestamp: number, newQuantity: number) => void; 
    onOrderPlaced: () => void; 
}> = ({ cart, discounts, onBack, onReset, onRemoveItem, onUpdateQuantity, onOrderPlaced }) => {
  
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
      <div className="text-center py-12 px-4 flex flex-col items-center justify-center animate-fade-in">
        <h1 className="font-display font-extrabold uppercase text-3xl sm:text-5xl tracking-[-0.03em] text-[#040f43] mb-4">Tu pedido está vacío</h1>
        <p className="text-[#040f43]/60 mb-8 text-base sm:text-lg max-w-md">Agregá un barril o kit de cerveza artesanal para empezar.</p>
        <button onClick={onBack} className="bg-[#040f43] text-white font-mono text-xs sm:text-sm uppercase tracking-[0.1em] font-bold py-4 px-8 hover:bg-[#28aae2] hover:text-[#040f43] transition-colors duration-200 cursor-pointer">
          Elegir kit
        </button>
      </div>
    );
  }

  const subtotal = Object.keys(groupedCart).reduce((sum: number, productId: string) => sum + groupedCart[productId].subtotal, 0);
  const totalDiscount = Object.keys(discounts).reduce((sum: number, productId: string) => sum + discounts[productId].amount, 0);
  const total = subtotal - totalDiscount;

  return (
    <div className="animate-fade-in max-w-4xl mx-auto">
      <div className="text-center mb-8 sm:mb-10">
        <h1 className="font-display font-extrabold uppercase text-3xl sm:text-5xl tracking-[-0.03em] text-[#040f43]">Tu Pedido</h1>
      </div>

      <div className="bg-white border-[1.5px] border-[#040f43] p-6 sm:p-10 mb-8">
        <div className="space-y-6">
          {Object.keys(groupedCart).map((productId: string) => {
            const group = groupedCart[productId];
            const discount = discounts[productId];
            return (
              <div key={productId} className="border-b border-[#040f43]/10 last:border-b-0 pb-6 last:pb-0">
                <div className="flex justify-between items-center mb-5">
                    <h2 className="font-display font-extrabold text-2xl sm:text-3xl tracking-[-0.02em] text-[#040f43]">{group.product.name}</h2>
                </div>
                
                <ul className="divide-y divide-[#040f43]/10 text-[#040f43]">
                  {group.items.map(item => (
                    <li key={item.timestamp} className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex-grow">
                        <p className="font-semibold text-base text-[#040f43]">{item.kit.name}</p>
                        {item.kit.hasExtraBarrelSelector && (
                          <p className="font-mono text-xs text-[#040f43]/50 mt-0.5">
                            Kit base + {item.quantity} barril{item.quantity > 1 ? 'es' : ''} de recambio
                          </p>
                        )}
                        <p className="font-mono font-bold text-lg text-[#040f43] tabular-nums mt-1">{formatCurrency(calculateItemTotal(item))}</p>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="flex items-center border border-[#040f43] bg-white">
                          <button 
                            type="button"
                            aria-label="Disminuir cantidad"
                            onClick={() => onUpdateQuantity(item.timestamp, Math.max(1, Number(item.quantity || 1) - 1))} 
                            disabled={Number(item.quantity) <= 1}
                            className="w-10 h-10 font-mono text-base font-bold text-[#040f43] hover:bg-[#040f43]/5 transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                          >-</button>
                          <span className="w-10 h-10 flex items-center justify-center font-mono text-base font-bold text-[#040f43] tabular-nums border-x border-[#040f43]/15">{item.quantity}</span>
                          <button 
                            type="button"
                            aria-label="Aumentar cantidad"
                            onClick={() => onUpdateQuantity(item.timestamp, Math.min(5, Number(item.quantity || 0) + 1))} 
                            disabled={Number(item.quantity) >= 5}
                            className="w-10 h-10 font-mono text-base font-bold text-[#040f43] hover:bg-[#040f43]/5 transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                          >+</button>
                        </div>
                        <button
                          type="button"
                          aria-label="Eliminar del pedido"
                          onClick={() => onRemoveItem(item.timestamp)}
                          className="w-10 h-10 border border-[#040f43]/20 text-[#040f43]/60 hover:border-red-600 hover:text-red-600 font-mono text-lg flex items-center justify-center transition-colors cursor-pointer"
                        >&times;</button>
                      </div>
                    </li>
                  ))}
                </ul>
                {discount && (
                    <p className="font-mono text-xs uppercase tracking-[0.06em] text-emerald-700 text-right mt-3 font-bold">
                        Ahorro aplicado: {formatCurrency(discount.amount)} en {group.product.name}
                    </p>
                )}
              </div>
            );
          })}
        </div>
        <div className="mt-8 pt-6 border-t border-[#040f43]/15 flex flex-col items-end space-y-2 text-[#040f43]">
            <p className="font-mono text-sm uppercase tracking-[0.06em] text-[#040f43]/60">
              Subtotal: <span className="text-[#040f43] font-bold tabular-nums">{formatCurrency(subtotal)}</span>
            </p>
            {totalDiscount > 0 && (
              <p className="font-mono text-sm uppercase tracking-[0.06em] text-emerald-700">
                Ahorro por cantidad: <span className="font-bold tabular-nums">-{formatCurrency(totalDiscount)}</span>
              </p>
            )}
            <p className="font-mono text-2xl sm:text-3xl font-bold pt-2">
              Total: <span className="text-[#040f43] tabular-nums">{formatCurrency(total)}</span>
            </p>
        </div>
      </div>

      <div className="space-y-4">
        <button
          onClick={handleWhatsAppClick}
          className="w-full bg-emerald-600 text-white font-mono text-xs sm:text-sm uppercase tracking-[0.1em] font-bold py-5 px-6 hover:bg-emerald-700 transition-colors duration-200 cursor-pointer flex items-center justify-center gap-3"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24">
            <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.894 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01s-.521.074-.792.372c-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.626.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z"/>
          </svg>
          <span>Finalizar y enviar por WhatsApp</span>
        </button>
        <button
          onClick={onBack}
          className="w-full border-[1.5px] border-[#040f43] bg-white text-[#040f43] font-mono text-xs sm:text-sm uppercase tracking-[0.1em] font-bold py-4 px-6 hover:bg-[#040f43] hover:text-white transition-colors duration-200 cursor-pointer"
        >
          + Agregar otro kit
        </button>
      </div>

      <div className="text-center mt-8">
        <button onClick={onReset} className="font-mono text-xs uppercase tracking-[0.08em] text-[#040f43]/50 hover:text-red-600 transition-colors py-2 px-4 cursor-pointer">
          Vaciar pedido y empezar de nuevo
        </button>
      </div>
    </div>
  );
};

const ConfirmationScreen: React.FC<{ onReset: () => void; lastOrder: { items: CartItem[]; discounts: AutomaticDiscounts } }> = ({ onReset, lastOrder }) => {
    const subtotal = lastOrder.items.reduce((sum: number, item: CartItem) => sum + calculateItemTotal(item), 0);
    const totalDiscountAmount = Object.keys(lastOrder.discounts).reduce((sum: number, discountKey: string) => sum + lastOrder.discounts[discountKey].amount, 0);
    const total = subtotal - totalDiscountAmount;
    const orderMessage = useMemo(() => generateOrderMessage(lastOrder.items, lastOrder.discounts), [lastOrder]);

    return (
        <div className="text-center py-6 flex flex-col items-center animate-fade-in max-w-2xl mx-auto">
            <div className="w-14 h-14 border-[1.5px] border-[#040f43] bg-[#28aae2] flex items-center justify-center mb-6">
              <svg xmlns="http://www.w3.org/2000/svg" className="w-7 h-7 text-[#040f43]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h1 className="font-display font-extrabold uppercase text-3xl sm:text-5xl tracking-[-0.03em] text-[#040f43] mb-4 text-balance">
              Pedido generado con éxito
            </h1>
            <p className="text-[#040f43]/60 mb-8 text-base sm:text-lg max-w-md">
              Gracias por tu pedido. Nos pondremos en contacto a la brevedad para coordinar la entrega.
            </p>

            {lastOrder.items.length > 0 && (
                <div className="bg-white border-[1.5px] border-[#040f43] p-6 sm:p-8 mb-8 w-full text-left">
                    <h2 className="font-display font-extrabold text-xl sm:text-2xl text-[#040f43] mb-4 pb-3 border-b border-[#040f43]/10">
                      Resumen de tu pedido
                    </h2>
                    <ul className="divide-y divide-[#040f43]/10 text-[#040f43]/90">
                        {lastOrder.items.map(item => (
                             <li key={item.timestamp} className="py-3 flex justify-between items-center gap-4">
                                <span className="flex-grow text-sm sm:text-base">
                                    {item.kit.name} de {item.product.name}{' '}
                                    {item.kit.hasExtraBarrelSelector
                                      ? `(con ${item.quantity} barril${item.quantity > 1 ? 'es' : ''} de recambio)`
                                      : `(x${item.quantity})`}
                                </span>
                                <span className="font-mono font-bold tabular-nums shrink-0">{formatCurrency(calculateItemTotal(item))}</span>
                            </li>
                        ))}
                    </ul>
                    <div className="mt-4 pt-4 border-t border-[#040f43]/15 text-right space-y-1">
                        <p className="font-mono text-xs uppercase tracking-[0.06em] text-[#040f43]/60">Subtotal: <span className="text-[#040f43] font-bold tabular-nums">{formatCurrency(subtotal)}</span></p>
                        {totalDiscountAmount > 0 && <p className="font-mono text-xs uppercase tracking-[0.06em] text-emerald-700">Ahorro por cantidad: <span className="font-bold tabular-nums">-{formatCurrency(totalDiscountAmount)}</span></p>}
                        <p className="font-mono text-xl font-bold text-[#040f43] pt-1">Total: <span className="tabular-nums">{formatCurrency(total)}</span></p>
                    </div>
                </div>
            )}
            
            <div className="pt-6 border-t border-[#040f43]/10 w-full">
                <p className="font-mono text-xs uppercase tracking-[0.08em] text-[#040f43]/60 mb-4">¿Necesitás reenviar el pedido?</p>
                <OrderActions orderMessage={orderMessage} />
            </div>

            <button onClick={onReset} className="mt-8 bg-[#040f43] text-white font-mono text-xs uppercase tracking-[0.1em] font-bold py-4 px-8 hover:bg-[#28aae2] hover:text-[#040f43] transition-colors duration-200 cursor-pointer">
                Hacer un nuevo pedido
            </button>
        </div>
    );
};

const MiniCart: React.FC<{ 
    cart: CartItem[], 
    discounts: AutomaticDiscounts,
    isExpanded: boolean,
    setIsExpanded: (expanded: boolean) => void,
    onGoToCart: () => void,
    onRemoveItem: (timestamp: number) => void,
    onUpdateQuantity: (timestamp: number, newQuantity: number) => void
}> = ({ cart, discounts, isExpanded, setIsExpanded, onGoToCart, onRemoveItem, onUpdateQuantity }) => {
    if (cart.length === 0) return null;

    const subtotal = cart.reduce((sum: number, item) => sum + calculateItemTotal(item), 0);
    const totalDiscount = Object.keys(discounts).reduce((sum: number, productId: string) => sum + discounts[productId].amount, 0);
    const total = subtotal - totalDiscount;
    const itemCount = cart.length;

    return (
        <>
            {/* Expanded Panel */}
            <div className={`fixed bottom-0 left-0 right-0 bg-[#f8f7f4] border-t-[1.5px] border-[#040f43] shadow-[0_-10px_30px_-15px_rgba(4,15,67,0.2)] z-40 transition-transform duration-300 ease-in-out ${isExpanded ? 'translate-y-0' : 'translate-y-full'}`}>
                <div className="max-w-[1200px] mx-auto">
                    <div className="px-4 sm:px-8 py-4 border-b border-[#040f43]/10 flex justify-between items-center bg-white">
                        <h3 className="font-display font-extrabold text-xl text-[#040f43]">Tu Pedido ({itemCount})</h3>
                        <button onClick={() => setIsExpanded(false)} aria-label="Cerrar resumen" className="w-10 h-10 border border-[#040f43]/15 flex items-center justify-center hover:bg-[#040f43]/5 transition-colors cursor-pointer">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-[#040f43]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                            </svg>
                        </button>
                    </div>

                    <div className="px-4 sm:px-8 py-4 space-y-3 max-h-52 overflow-y-auto bg-white">
                        {cart.map(item => (
                          <div key={item.timestamp} className="grid grid-cols-[1fr_auto_auto] gap-3 items-center text-sm py-2 border-b border-[#040f43]/10 last:border-b-0">
                             <div className="min-w-0">
                                <p className="font-semibold truncate text-[#040f43]">{item.kit.name} de {item.product.name}</p>
                                <p className="font-mono font-bold text-[#040f43]/80 tabular-nums">{formatCurrency(calculateItemTotal(item))}</p>
                             </div>
                             <div className="flex items-center border border-[#040f43] bg-white">
                                <button 
                                  onClick={() => onUpdateQuantity(item.timestamp, Math.max(1, Number(item.quantity) - 1))}
                                  disabled={Number(item.quantity) <= 1}
                                  className="text-[#040f43] w-8 h-8 font-mono font-bold hover:bg-[#040f43]/5 flex items-center justify-center disabled:opacity-30 cursor-pointer"
                                >-</button>
                                <span className="text-[#040f43] font-mono font-bold w-7 text-center tabular-nums border-x border-[#040f43]/15">{item.quantity}</span>
                                <button 
                                  onClick={() => onUpdateQuantity(item.timestamp, Math.min(5, Number(item.quantity) + 1))}
                                  disabled={Number(item.quantity) >= 5}
                                  className="text-[#040f43] w-8 h-8 font-mono font-bold hover:bg-[#040f43]/5 flex items-center justify-center disabled:opacity-30 cursor-pointer"
                                >+</button>
                             </div>
                             <button onClick={() => onRemoveItem(item.timestamp)} aria-label="Eliminar" className="text-[#040f43]/50 hover:text-red-600 font-mono text-lg w-8 h-8 flex items-center justify-center cursor-pointer">&times;</button>
                          </div>
                        ))}
                    </div>

                    <div className="px-4 sm:px-8 py-4 border-t border-[#040f43]/10 bg-[#f8f7f4]">
                        <div className="flex justify-between items-center mb-4">
                            <span className="font-mono text-xs uppercase tracking-[0.08em] font-bold text-[#040f43]/70">Total Final</span>
                            <span className="font-mono font-bold text-2xl text-[#040f43] tabular-nums">{formatCurrency(total)}</span>
                        </div>
                        <button onClick={onGoToCart} className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-mono text-xs sm:text-sm uppercase tracking-[0.1em] font-bold py-4 px-4 transition-colors cursor-pointer">
                            Confirmar pedido
                        </button>
                    </div>
                </div>
            </div>

            {/* Collapsed Button */}
            <div
                onClick={() => setIsExpanded(true)}
                className={`fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 cursor-pointer group transition-all duration-200 ${isExpanded ? 'opacity-0 scale-90 pointer-events-none' : 'opacity-100 scale-100'}`}
            >
                <div className="bg-[#040f43] text-white border-[1.5px] border-[#040f43] shadow-2xl py-3 px-5 flex items-center gap-3 group-hover:bg-[#28aae2] group-hover:text-[#040f43] transition-colors">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                        <circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>
                    </svg>
                    <span className="font-mono font-bold text-base tabular-nums whitespace-nowrap">{formatCurrency(total)}</span>
                    <span className="font-mono text-[0.65rem] uppercase tracking-[0.08em] opacity-80 whitespace-nowrap">Ver pedido &rarr;</span>
                </div>
            </div>
        </>
    );
};


// --- Main App Component ---

function App() {
  const [screen, setScreen] = useState<Screen>('home');
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
        const savedCart = window.localStorage.getItem('barrilesYaCart');
        if (savedCart) {
            const parsedCart = JSON.parse(savedCart);
            if (Array.isArray(parsedCart)) {
                return parsedCart
                    .filter((item: any) => item?.product?.id === 'cerveza')
                    .map((item: any) => ({
                        ...item,
                        quantity: Number(item.quantity || 0)
                    }));
            }
        }
        return [];
    } catch (error) {
        console.error("Could not parse cart from localStorage", error);
        return [];
    }
  });
  
  const [automaticDiscounts, setAutomaticDiscounts] = useState<AutomaticDiscounts>({});
  const [lastOrderInfo, setLastOrderInfo] = useState<{ items: CartItem[], discounts: AutomaticDiscounts }>({ items: [], discounts: {} });
  const [productCategories, setProductCategories] = useState<ProductCategory[]>(PRODUCT_CATEGORIES);
  const allLiveProducts = useMemo(() => productCategories.flatMap(c => c.products), [productCategories]);
  const craftBeerProduct = useMemo(
    () => allLiveProducts.find(p => p.id === 'cerveza') || PRODUCT_CATEGORIES[0].products[0],
    [allLiveProducts]
  );
  const [priceLastUpdated, setPriceLastUpdated] = useState<string>('');
  const [isLoadingPrices, setIsLoadingPrices] = useState<boolean>(true);
  const [isInitialLoad, setIsInitialLoad] = useState<boolean>(true);
  const [isMiniCartExpanded, setIsMiniCartExpanded] = useState(false);
  const [isCartShaking, setIsCartShaking] = useState(false);

  const [feedbackMessage, setFeedbackMessage] = useState<string>('');
  const [isFeedbackVisible, setIsFeedbackVisible] = useState(false);
  const feedbackTimers = useRef<{ visibility: number | null, clear: number | null }>({ visibility: null, clear: null });
  const cartIconRef = useRef<HTMLDivElement>(null);
  const [animationConfig, setAnimationConfig] = useState<{
      active: boolean;
      imgSrc: string | null;
      startRect: DOMRect | null;
  }>({ active: false, imgSrc: null, startRect: null });

  // --- History Navigation Logic ---
  const navigate = useCallback((newScreen: Screen) => {
    const state = { screen: newScreen };
    window.history.pushState(state, '');
    setScreen(newScreen);
  }, []);

  useEffect(() => {
    window.history.replaceState({ screen: 'home' }, '');

    const handlePopState = (event: PopStateEvent) => {
      if (event.state?.screen) {
        setScreen(event.state.screen);
      } else {
        setScreen('home');
      }
    };
    
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);


  useEffect(() => {
    const PRICE_CACHE_KEY = 'barrilesYaPrices';
    const PRICE_TIMESTAMP_KEY = 'barrilesYaPriceTimestamp';
    const GOOGLE_SHEET_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vRzBXKoYgw1cRrhr4VTIQLEfQ30NrCGlmDIgacvLoUYN_eTnnZ7qMvdxVMNhqHIrg6cwchewxYUesv_/pub?gid=0&single=true&output=csv';

    const updateProductsWithPrices = (prices: PriceData) => {
        const updatedCategories = PRODUCT_CATEGORIES.map(category => ({
            ...category,
            products: category.products.map(product => {
                const productPrices = prices[product.id];
                if (!productPrices) return product;

                const newKits = product.kits.map(kit => {
                    let newPrice = kit.price;
                    let newExtraBarrelPrice = kit.pricePerExtraBarrel;
                    
                    if (kit.id.includes('solo-barril') && productPrices.barril !== undefined) {
                        newPrice = productPrices.barril;
                    }
                    if (kit.id.includes('kit-completo') && productPrices.kitCompleto !== undefined) {
                        newPrice = productPrices.kitCompleto;
                    }
                    if (kit.id.includes('kit-extra') && productPrices.kitCompleto !== undefined && productPrices.barril !== undefined) {
                        newPrice = productPrices.kitCompleto;
                        newExtraBarrelPrice = productPrices.barril;
                    }
                    return { ...kit, price: newPrice, pricePerExtraBarrel: newExtraBarrelPrice };
                });
                return { ...product, kits: newKits };
            })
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
        } catch (e) { console.error("Failed to load cached prices", e); }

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
                throw new Error('Could not find required columns in CSV (Producto, Precio barril (ARS), Precio kit completo (ARS))');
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
                
                if (productName.includes('cerveza') && !productName.includes('+')) {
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
                        newPrices['cerveza'] = priceEntry;
                    }
                }
            }
            
            if (Object.keys(newPrices).length > 0) {
                updateProductsWithPrices(newPrices);
                const timestamp = new Date().toLocaleString('es-AR', {
                    day: 'numeric',
                    month: 'long',
                    hour: '2-digit',
                    minute: '2-digit'
                });
                localStorage.setItem(PRICE_CACHE_KEY, JSON.stringify(newPrices));
                localStorage.setItem(PRICE_TIMESTAMP_KEY, timestamp);
                setPriceLastUpdated(timestamp);
            }
        } catch (error) {
            console.error("Failed to fetch prices from CSV, using cached/default values:", error);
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
    type GroupedProduct = { product: Product, totalBarrelQuantity: number, subtotal: number };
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
                amount: (group.subtotal * applicableTier.percentage) / 100
            };
        }
    }
    setAutomaticDiscounts(newDiscounts);

  }, [cart, allLiveProducts]);

  const handleUpdateCartQuantity = useCallback((timestamp: number, newQuantity: number) => {
    setCart(prevCart => prevCart.map(item => 
        item.timestamp === timestamp ? { ...item, quantity: newQuantity } : item
    ));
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

  const handleAddToCart = useCallback((product: Product, kit: Kit, quantity: number, imageElement: HTMLImageElement) => {
    const startRect = imageElement.getBoundingClientRect();
    setAnimationConfig({ active: true, imgSrc: imageElement.src, startRect });
    
    setTimeout(() => {
      const existingItem = cart.find(item => item.kit.id === kit.id);

      if (existingItem) {
          const newQuantity = existingItem.quantity + quantity;
          handleUpdateCartQuantity(existingItem.timestamp, newQuantity);
      } else {
          const newItem: CartItem = { product, kit, quantity, timestamp: Date.now() };
          setCart(prevCart => [...prevCart, newItem]);
      }
      showFeedback('¡Agregado al pedido!');
    }, 100);

  }, [cart, handleUpdateCartQuantity]);
  
  const handleRemoveFromCart = useCallback((timestamp: number) => {
    setCart(prevCart => prevCart.filter(item => item.timestamp !== timestamp));
  }, []);
  
  const handleOrderPlaced = useCallback(() => {
    setLastOrderInfo({ items: [...cart], discounts: automaticDiscounts });
    setCart([]);
    navigate('confirmation');
  }, [cart, automaticDiscounts, navigate]);

  const goHome = useCallback(() => {
      navigate('home');
  }, [navigate]);
  
  const goToCart = useCallback(() => {
      setIsMiniCartExpanded(false);
      navigate('cart');
  }, [navigate]);

  const resetOrder = useCallback(() => {
    setLastOrderInfo({ items: [], discounts: {} });
    setCart([]);
    navigate('home');
  }, [navigate]);

  const renderScreen = () => {
    switch (screen) {
      case 'cart':
        return <Cart cart={cart} discounts={automaticDiscounts} onBack={goHome} onReset={resetOrder} onRemoveItem={handleRemoveFromCart} onUpdateQuantity={handleUpdateCartQuantity} onOrderPlaced={handleOrderPlaced} />;
      case 'confirmation':
        return <ConfirmationScreen onReset={resetOrder} lastOrder={lastOrderInfo} />;
      case 'home':
      default:
        return <BeerConfigurator product={craftBeerProduct} onAddToCart={handleAddToCart} isLoadingPrices={isLoadingPrices} />;
    }
  };

  const cartItemCount = cart.length;

  return (
    <div className="min-h-screen w-full overflow-x-hidden flex flex-col font-sans text-[#040f43] relative bg-[#f8f7f4]">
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
      <header className="bg-[#040f43] text-white w-full">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-8 py-4 sm:py-6 flex justify-between items-center gap-4 sm:gap-8">
            <button
                type="button"
                onClick={resetOrder}
                className="font-display font-extrabold text-2xl sm:text-[2rem] tracking-[-0.04em] uppercase whitespace-nowrap shrink-0 cursor-pointer text-white hover:text-[#28aae2] transition-colors"
            >
                PUMP
            </button>

            <nav className="flex items-center gap-4 sm:gap-8 shrink-0">
                <a
                    href="https://calculadorabarrilitos.netlify.app/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono uppercase text-[0.7rem] sm:text-xs tracking-[0.08em] sm:tracking-[0.1em] text-white/70 hover:text-white transition-colors duration-200 whitespace-nowrap shrink-0"
                >
                    Calculadora
                </a>
                <div
                    ref={cartIconRef}
                    onClick={goToCart}
                    role="button"
                    tabIndex={0}
                    aria-label="Ir al pedido"
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') goToCart(); }}
                    className={`relative cursor-pointer p-1.5 text-white hover:text-[#28aae2] transition-colors shrink-0 ${isCartShaking ? 'animate-shake' : ''}`}
                >
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>
                    </svg>
                    {cartItemCount > 0 && (
                        <span className="absolute -top-1 -right-1.5 bg-[#28aae2] text-[#040f43] font-mono text-[0.65rem] font-bold w-5 h-5 flex items-center justify-center tabular-nums">
                            {cartItemCount}
                        </span>
                    )}
                </div>
            </nav>
        </div>
      </header>
      <main className="flex-1 max-w-[1200px] mx-auto px-4 sm:px-8 py-8 sm:py-16 w-full pb-28 sm:pb-16 overflow-x-hidden">
          {isInitialLoad ? (
            <div className="animate-fade-in">
              <section className="text-center mb-8 sm:mb-16">
                <h1 className="font-display font-extrabold text-[clamp(1.65rem,6.8vw,5.5rem)] leading-[0.95] sm:leading-[0.88] tracking-[-0.03em] sm:tracking-[-0.05em] uppercase text-[#040f43] mb-4 sm:mb-6 text-balance break-words">
                  Hecho para compartir
                </h1>
                <p className="text-base sm:text-[1.1rem] text-[#040f43]/60 max-w-[600px] mx-auto leading-[1.6]">
                  Cargando precios actualizados...
                </p>
              </section>
              <BeerConfiguratorSkeleton />
            </div>
          ) : (
            renderScreen()
          )}
      </main>
      <footer className="py-8 px-4 border-t border-[#040f43]/10 text-center font-mono text-[0.65rem] uppercase tracking-[0.05em] text-[#040f43]/50 space-y-2">
        <p>&copy; {new Date().getFullYear()} BarrilesYA!. Todos los derechos reservados.</p>
        {priceLastUpdated && <p>Precios actualizados: {priceLastUpdated}</p>}
      </footer>
       {feedbackMessage && (
          <div className={`fixed top-6 left-1/2 -translate-x-1/2 max-w-[calc(100vw-2rem)] bg-[#040f43] text-white border-[1.5px] border-[#28aae2] font-mono text-xs uppercase tracking-[0.08em] py-3 px-6 shadow-lg z-50 transition-all duration-200 ${isFeedbackVisible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4'}`}>
              {feedbackMessage}
          </div>
      )}
      {screen === 'home' && (
        <MiniCart 
            cart={cart} 
            discounts={automaticDiscounts} 
            isExpanded={isMiniCartExpanded}
            setIsExpanded={setIsMiniCartExpanded}
            onGoToCart={goToCart}
            onRemoveItem={handleRemoveFromCart}
            onUpdateQuantity={handleUpdateCartQuantity}
        />
      )}
    </div>
  );
}

export default App;
