import React, { useState, useEffect } from 'react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { trackProductEvent } from '../utils/popularity';
import { Button } from '../components/ui/Button';
import { ArrowLeft, MessageCircle, User, CheckCircle2 } from 'lucide-react';
import { Link } from 'react-router-dom';

export function CheckoutPage() {
  const { cartItems, cartTotal, clearCart, updateQuantity, removeFromCart, getLiveStock } = useCart();
  const { currentUser, openAuthModal, saveCheckoutCustomer } = useAuth();
  const [createAccount, setCreateAccount] = useState(false);
  const [checkoutStockWarning, setCheckoutStockWarning] = useState('');
  const [formData, setFormData] = useState({
    name: currentUser?.name || '',
    phone: currentUser?.phone || '',
    address: currentUser?.address || '',
    city: currentUser?.city || 'Calarcá',
    email: currentUser?.email || '',
    password: '',
    paymentMethod: 'nequi',
    notes: ''
  });

  useEffect(() => {
    if (currentUser) {
      setFormData(prev => ({
        ...prev,
        name: prev.name || currentUser.name || '',
        phone: prev.phone || currentUser.phone || '',
        address: prev.address || currentUser.address || '',
        city: prev.city || currentUser.city || 'Calarcá',
        email: prev.email || currentUser.email || ''
      }));
    }
  }, [currentUser]);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleCheckoutSubmit = (e) => {
    e.preventDefault();

    // Verificar en vivo que ningún producto supere su disponibilidad real antes de enviar por WhatsApp
    const outItems = [];
    const overItems = [];
    cartItems.forEach((item) => {
      const liveStock = getLiveStock(item.id, item.stock);
      if (liveStock <= 0) {
        outItems.push(item);
      } else if (item.quantity > liveStock) {
        overItems.push({ item, liveStock });
      }
    });

    if (outItems.length > 0 || overItems.length > 0) {
      outItems.forEach((item) => removeFromCart(item.id));
      overItems.forEach(({ item, liveStock }) => updateQuantity(item.id, liveStock));
      if (overItems.length > 0 && outItems.length === 0) {
        const first = overItems[0];
        setCheckoutStockWarning(
          first.liveStock === 1
            ? `Debido a la disponibilidad, solo queda 1 unidad de ${first.item.name} y ajustamos tu pedido.`
            : `Debido a la disponibilidad, solo hay ${first.liveStock} artículos de ${first.item.name} y ajustamos tu pedido.`
        );
      } else {
        setCheckoutStockWarning('Debido a la disponibilidad, retiramos los productos agotados de tu pedido.');
      }
      return;
    }

    setCheckoutStockWarning('');
    
    // Crear el mensaje formateado para enviar por WhatsApp
    const phoneNumber = "573218839425"; // Número oficial
    let orderDetails = `*NUEVO PEDIDO LUNA VIVA BEAUTY*\n\n`;
    orderDetails += `*Cliente:* ${formData.name}\n`;
    const customerEmail = currentUser?.email || (createAccount ? formData.email.trim().toLowerCase() : '');
    if (customerEmail) {
      orderDetails += `*Email:* ${customerEmail}\n`;
    }
    orderDetails += `*Teléfono:* ${formData.phone}\n`;
    orderDetails += `*Dirección:* ${formData.address}, ${formData.city}\n`;
    orderDetails += `*Método de Pago:* ${formData.paymentMethod.toUpperCase()}\n`;
    if (formData.notes) {
      orderDetails += `*Notas:* ${formData.notes}\n`;
    }
    orderDetails += `\n*Productos:*\n`;
    
    cartItems.forEach((item, index) => {
      const priceText = item.price ? `$ ${item.price.toLocaleString('es-CO')}` : '[Precio a definir]';
      orderDetails += `${index + 1}. ${item.name} (${item.brand}) x${item.quantity} - ${priceText}\n`;
    });

    if (cartTotal > 0) {
      orderDetails += `\n*Total Estimado:* $ ${cartTotal.toLocaleString('es-CO')}\n`;
    }

    const waLink = `https://wa.me/${phoneNumber}?text=${encodeURIComponent(orderDetails)}`;

    // Guardar o actualizar automáticamente a la clienta en Supabase (con o sin contraseña) sin frenar el pedido
    if (typeof saveCheckoutCustomer === 'function') {
      saveCheckoutCustomer({
        name: formData.name,
        phone: formData.phone,
        address: formData.address,
        city: formData.city,
        email: createAccount ? formData.email : '',
        password: createAccount ? formData.password : '',
        createAccount,
        orderTotal: cartTotal
      });
    }
    
    // Registrar compras en el algoritmo de popularidad
    cartItems.forEach(item => {
      if (item?.id) trackProductEvent(item.id, 'purchase');
    });

    // Abrir WhatsApp en otra pestaña inmediatamente (evita bloqueadores de popups)
    window.open(waLink, '_blank');
    
    // Limpiar carrito después de enviar
    clearCart();
  };

  if (cartItems.length === 0) {
    return (
      <div style={{ padding: 'var(--space-16) 0', textAlign: 'center', backgroundColor: 'var(--bg-primary)', minHeight: '100vh' }}>
        <div className="container">
          <h2>Tu bolsa está vacía</h2>
          <p style={{ marginBottom: 'var(--space-6)' }}>Agrega productos a tu bolsa para continuar con el pago.</p>
          <Link to="/shop">
            <Button variant="primary">Explorar Tienda</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div style={{ backgroundColor: 'var(--bg-primary)', minHeight: '100vh', padding: 'var(--space-10) 0' }}>
      <div className="container" style={{ maxWidth: '800px' }}>
        
        <Link to="/shop" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)', marginBottom: 'var(--space-8)', fontSize: 'var(--text-sm)', fontWeight: '500' }}>
          <ArrowLeft size={16} /> Volver a la Tienda
        </Link>

        <h1 style={{ fontSize: 'var(--text-4xl)', color: 'var(--text-primary)', marginBottom: 'var(--space-8)' }}>
          Finalizar Compra
        </h1>

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: 'var(--space-8)'
        }}>
          {/* Formulario */}
          <div style={{ backgroundColor: 'white', borderRadius: 'var(--radius-xl)', padding: 'var(--space-6)', boxShadow: 'var(--shadow-sm)' }}>
            
            {currentUser ? (
              <div style={{
                backgroundColor: '#F0FDF4',
                border: '1px solid #BBF7D0',
                borderRadius: '8px',
                padding: '10px 14px',
                marginBottom: '16px',
                display: 'flex',
                alignItems: 'center',
                gap: '10px'
              }}>
                <CheckCircle2 size={18} color="#16A34A" style={{ flexShrink: 0 }} />
                <div style={{ fontSize: '12px', color: '#166534' }}>
                  Comprando con tu cuenta <strong>{currentUser.name}</strong> ({currentUser.email}).
                </div>
              </div>
            ) : (
              <div style={{
                backgroundColor: '#FFF0F5',
                border: '1px solid #FEDDE6',
                borderRadius: '8px',
                padding: '10px 14px',
                marginBottom: '16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                flexWrap: 'wrap'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: '#8A5B66' }}>
                  <User size={15} />
                  <span>¿Tienes cuenta registrada?</span>
                </div>
                <button
                  type="button"
                  onClick={() => openAuthModal('login')}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#8A5B66',
                    fontWeight: '700',
                    fontSize: '12px',
                    textDecoration: 'underline',
                    cursor: 'pointer',
                    padding: 0
                  }}
                >
                  Inicia sesión aquí
                </button>
              </div>
            )}

            <h3 style={{ fontSize: 'var(--text-xl)', marginBottom: 'var(--space-4)' }}>Datos de Envío</h3>
            <form onSubmit={handleCheckoutSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: 'var(--text-sm)', fontWeight: '500' }}>Nombre Completo</label>
                <input 
                  type="text" 
                  name="name" 
                  required 
                  value={formData.name} 
                  onChange={handleChange}
                  placeholder="Ej. Laura Rosero"
                  style={{ padding: '8px 12px', border: '1px solid var(--rosa-suave)', borderRadius: 'var(--radius-md)' }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: 'var(--text-sm)', fontWeight: '500' }}>Celular / WhatsApp</label>
                <input 
                  type="tel" 
                  name="phone" 
                  required 
                  value={formData.phone} 
                  onChange={handleChange}
                  placeholder="Ej. 3001234567"
                  style={{ padding: '8px 12px', border: '1px solid var(--rosa-suave)', borderRadius: 'var(--radius-md)' }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: 'var(--text-sm)', fontWeight: '500' }}>Ciudad</label>
                <input 
                  type="text" 
                  name="city" 
                  required 
                  value={formData.city} 
                  onChange={handleChange}
                  placeholder="Ej. Calarcá"
                  style={{ padding: '8px 12px', border: '1px solid var(--rosa-suave)', borderRadius: 'var(--radius-md)' }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: 'var(--text-sm)', fontWeight: '500' }}>Dirección de Entrega</label>
                <input 
                  type="text" 
                  name="address" 
                  required 
                  value={formData.address} 
                  onChange={handleChange}
                  placeholder="Ej. Calle 30 # 24-10"
                  style={{ padding: '8px 12px', border: '1px solid var(--rosa-suave)', borderRadius: 'var(--radius-md)' }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: 'var(--text-sm)', fontWeight: '500' }}>Método de Pago</label>
                <select 
                  name="paymentMethod" 
                  value={formData.paymentMethod} 
                  onChange={handleChange}
                  style={{ padding: '8px 12px', border: '1px solid var(--rosa-suave)', borderRadius: 'var(--radius-md)' }}
                >
                  <option value="nequi">Nequi</option>
                  <option value="daviplata">Daviplata</option>
                  <option value="transferencia">Transferencia Bancaria</option>
                  <option value="efectivo">Efectivo contra entrega (Calarcá)</option>
                </select>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: 'var(--text-sm)', fontWeight: '500' }}>Notas del pedido</label>
                <textarea 
                  name="notes" 
                  value={formData.notes} 
                  onChange={handleChange}
                  placeholder="Ej. Tono del corrector, indicaciones del envío..."
                  style={{ padding: '8px 12px', border: '1px solid var(--rosa-suave)', borderRadius: 'var(--radius-md)', minHeight: '80px', fontFamily: 'var(--font-body)' }}
                />
              </div>

              {!currentUser && (
                <div style={{
                  backgroundColor: '#FFF5F8',
                  border: '1px solid #FEDDE6',
                  borderRadius: '12px',
                  padding: '12px 14px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px'
                }}>
                  <label style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    cursor: 'pointer',
                    fontSize: '13px',
                    fontWeight: '600',
                    color: '#3B3537'
                  }}>
                    <input
                      type="checkbox"
                      checked={createAccount}
                      onChange={(e) => setCreateAccount(e.target.checked)}
                      style={{ width: '16px', height: '16px', accentColor: '#8A5B66', cursor: 'pointer' }}
                    />
                    <span>Guardar mis datos para futuras compras (crear cuenta opcional)</span>
                  </label>

                  {createAccount && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '500', color: '#555' }}>Correo electrónico</label>
                        <input
                          type="email"
                          name="email"
                          required={createAccount}
                          value={formData.email}
                          onChange={handleChange}
                          placeholder="tu@correo.com"
                          style={{ padding: '8px 10px', border: '1px solid #E5D5DC', borderRadius: '8px', fontSize: '13px', backgroundColor: '#FFFFFF' }}
                        />
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '500', color: '#555' }}>Contraseña (mín. 4 caracteres)</label>
                        <input
                          type="password"
                          name="password"
                          required={createAccount}
                          minLength={4}
                          value={formData.password}
                          onChange={handleChange}
                          placeholder="••••••"
                          style={{ padding: '8px 10px', border: '1px solid #E5D5DC', borderRadius: '8px', fontSize: '13px', backgroundColor: '#FFFFFF' }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {checkoutStockWarning && (
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  marginTop: '4px',
                  marginBottom: '6px'
                }}>
                  <span style={{
                    width: '18px',
                    height: '18px',
                    borderRadius: '50%',
                    backgroundColor: '#EF4444',
                    color: '#FFFFFF',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '12px',
                    fontWeight: '800',
                    flexShrink: 0,
                    lineHeight: 1
                  }}>
                    !
                  </span>
                  <span style={{ color: '#8D6A5A', fontSize: '13.5px', fontWeight: '600', lineHeight: 1.35 }}>
                    {checkoutStockWarning}
                  </span>
                </div>
              )}

              <Button type="submit" variant="primary" size="lg" style={{ display: 'flex', gap: '8px', backgroundColor: '#25D366', color: 'white', marginTop: 'var(--space-2)' }}>
                <MessageCircle size={20} /> Procesar en WhatsApp
              </Button>

            </form>
          </div>

          {/* Resumen del pedido */}
          <div style={{ backgroundColor: 'white', borderRadius: 'var(--radius-xl)', padding: 'var(--space-6)', boxShadow: 'var(--shadow-sm)', height: 'fit-content' }}>
            <h3 style={{ fontSize: 'var(--text-xl)', marginBottom: 'var(--space-4)' }}>Resumen</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', marginBottom: 'var(--space-6)' }}>
              {cartItems.map((item) => (
                <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--text-sm)' }}>
                  <span style={{ color: 'var(--text-primary)' }}>{item.name} x{item.quantity}</span>
                  <span style={{ fontWeight: '500' }}>{item.price ? `$ ${(item.price * item.quantity).toLocaleString('es-CO')}` : '[PRECIO]'}</span>
                </div>
              ))}
            </div>
            <div style={{ borderTop: '1px solid var(--rosa-suave)', paddingTop: 'var(--space-4)', display: 'flex', justifyContent: 'space-between', fontWeight: '600', fontSize: 'var(--text-lg)' }}>
              <span>Total Estimado</span>
              <span>{cartTotal > 0 ? `$ ${cartTotal.toLocaleString('es-CO')}` : '[Definir Precios]'}</span>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
