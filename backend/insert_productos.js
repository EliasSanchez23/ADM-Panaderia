const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// Conectar a la base de datos SQLite
const dbPath = path.join(__dirname, 'database/panaderia.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error al conectar a la base de datos:', err.message);
  } else {
    console.log('Conectado a la base de datos SQLite');
    
    // Insertar productos de ejemplo
    const productosEjemplo = [
      { nombre: 'Pan Ciabatta', precio: 2500, descripcion: 'Pan artesanal tipo ciabatta' },
      { nombre: 'Pan Doblado', precio: 1800, descripcion: 'Pan tradicional doblado' },
      { nombre: 'Empanada de Pino', precio: 1200, descripcion: 'Empanada tradicional chilena' },
      { nombre: 'Pan Valdiviano', precio: 2200, descripcion: 'Pan especial valdiviano' },
      { nombre: 'Pan Amarillo', precio: 1500, descripcion: 'Pan dulce amarillo' }
    ];

    // Limpiar tabla de productos primero
    db.run('DELETE FROM productos', (err) => {
      if (err) {
        console.error('Error limpiando productos:', err);
      } else {
        console.log('Tabla de productos limpiada');
        
        // Insertar productos
        productosEjemplo.forEach((producto, index) => {
          db.run(
            'INSERT INTO productos (nombre, precio, descripcion) VALUES (?, ?, ?)',
            [producto.nombre, producto.precio, producto.descripcion],
            function(err) {
              if (err) {
                console.error(`Error insertando producto ${producto.nombre}:`, err);
              } else {
                console.log(`Producto creado: ${producto.nombre} (ID: ${this.lastID})`);
              }
              
              // Cerrar la base de datos después del último producto
              if (index === productosEjemplo.length - 1) {
                setTimeout(() => {
                  db.close((err) => {
                    if (err) {
                      console.error('Error cerrando la base de datos:', err);
                    } else {
                      console.log('Base de datos cerrada correctamente');
                    }
                  });
                }, 100);
              }
            }
          );
        });
      }
    });
  }
});