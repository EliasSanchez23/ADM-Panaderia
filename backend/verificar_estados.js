const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// Conectar a la base de datos
const dbPath = path.join(__dirname, '../database/panaderia.db');
const db = new sqlite3.Database(dbPath);

console.log('🔍 Verificando estados de pedidos...');

// Consultar estados de pedidos
db.all('SELECT estado, COUNT(*) as cantidad FROM pedidos GROUP BY estado', (err, estados) => {
  if (err) {
    console.error('❌ Error al consultar estados:', err.message);
    return;
  }
  
  console.log('📊 Estados de pedidos:');
  estados.forEach(estado => {
    console.log(`   ${estado.estado}: ${estado.cantidad} pedidos`);
  });
  
  // Consultar pedidos pendientes y en proceso específicamente
  db.all("SELECT id, estado, fecha FROM pedidos WHERE estado IN ('pendiente', 'en_proceso') ORDER BY id DESC LIMIT 10", (err, pendientes) => {
    if (err) {
      console.error('❌ Error al consultar pedidos pendientes:', err.message);
    } else {
      console.log(`\n🔄 Pedidos pendientes/en proceso (${pendientes.length}):`);
      pendientes.forEach(pedido => {
        console.log(`   ID: ${pedido.id}, Estado: ${pedido.estado}, Fecha: ${pedido.fecha}`);
      });
    }
    
    db.close();
  });
});