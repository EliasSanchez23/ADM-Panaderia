const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// Conectar a la base de datos
const dbPath = path.join(__dirname, '../database/panaderia.db');
const db = new sqlite3.Database(dbPath);

console.log('🔍 Verificando pedidos en la base de datos...');

// Consultar todos los pedidos
db.all('SELECT * FROM pedidos ORDER BY id DESC', (err, pedidos) => {
  if (err) {
    console.error('❌ Error al consultar pedidos:', err.message);
    return;
  }
  
  console.log(`📊 Total de pedidos encontrados: ${pedidos.length}`);
  
  if (pedidos.length > 0) {
    console.log('\n📋 Últimos 5 pedidos:');
    pedidos.slice(0, 5).forEach((pedido, index) => {
      console.log(`${index + 1}. ID: ${pedido.id}, Cliente: ${pedido.cliente_id}, Fecha: ${pedido.fecha}, Total: $${pedido.total}`);
    });
    
    // Consultar detalles del último pedido
    const ultimoPedidoId = pedidos[0].id;
    console.log(`\n🔍 Detalles del pedido más reciente (ID: ${ultimoPedidoId}):`);
    
    db.all('SELECT * FROM detalles_pedido WHERE pedido_id = ?', [ultimoPedidoId], (err, detalles) => {
      if (err) {
        console.error('❌ Error al consultar detalles:', err.message);
      } else {
        console.log(`   Número de productos: ${detalles.length}`);
        detalles.forEach((detalle, index) => {
          console.log(`   ${index + 1}. Producto ID: ${detalle.producto_id}, Cantidad: ${detalle.cantidad}, Precio: $${detalle.precio_unitario}, Subtotal: $${detalle.subtotal}`);
        });
      }
      
      db.close();
    });
  } else {
    console.log('⚠️ No se encontraron pedidos en la base de datos');
    db.close();
  }
});