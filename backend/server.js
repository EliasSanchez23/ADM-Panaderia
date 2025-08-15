const express = require('express');
const cors = require('cors');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');
const Joi = require('joi');
const winston = require('winston');
const { sendWelcomeEmail, verifyEmailConfig } = require('./utils/emailService');
require('dotenv').config();

// Inicializar la aplicación Express
const app = express();
const PORT = process.env.PORT || 5000;

// Configurar logger
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.Console(),
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' })
  ]
});

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 900000, // 15 minutos
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  message: { error: 'Demasiadas solicitudes, intenta más tarde' },
  standardHeaders: true,
  legacyHeaders: false
});

// Configurar CORS
const corsOptions = {
  origin: function (origin, callback) {
    // Permitir requests sin origin (como aplicaciones móviles o Postman)
    if (!origin) return callback(null, true);
    
    // Lista de orígenes permitidos
    const allowedOrigins = [
      'http://localhost:3000',
      'http://127.0.0.1:3000',
      process.env.CORS_ORIGIN
    ];
    
    // Obtener IP local para permitir acceso desde la red
    const os = require('os');
    const networkInterfaces = os.networkInterfaces();
    for (const interfaceName in networkInterfaces) {
      const interfaces = networkInterfaces[interfaceName];
      for (const iface of interfaces) {
        if (iface.family === 'IPv4' && !iface.internal) {
          allowedOrigins.push(`http://${iface.address}:3000`);
          allowedOrigins.push(`https://${iface.address}:3000`);
        }
      }
    }
    
    // Permitir cualquier origen en desarrollo
    if (process.env.NODE_ENV !== 'production') {
      return callback(null, true);
    }
    
    if (allowedOrigins.indexOf(origin) !== -1 || !origin) {
      callback(null, true);
    } else {
      callback(new Error('No permitido por CORS'));
    }
  },
  credentials: true,
  optionsSuccessStatus: 200
};

// Middleware
app.use(cors(corsOptions));
app.use(express.json());
app.use('/api/', limiter);

// Middleware de logging
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.url} - IP: ${req.ip}`);
  next();
});

// Conectar a la base de datos SQLite
const dbPath = path.join(__dirname, '../database/panaderia.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error al conectar a la base de datos:', err.message);
  } else {
    console.log('Conectado a la base de datos SQLite');
    // Crear tablas si no existen
    db.serialize(() => {
      // Tabla de clientes
      db.run(`CREATE TABLE IF NOT EXISTS clientes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL,
        telefono TEXT,
        direccion TEXT,
        email TEXT,
        fecha_registro DATETIME DEFAULT CURRENT_TIMESTAMP
      )`);

      // Tabla de pedidos
      db.run(`CREATE TABLE IF NOT EXISTS pedidos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        cliente_id INTEGER,
        fecha DATE NOT NULL,
        periodo TEXT CHECK(periodo IN ('mañana', 'tarde')) NOT NULL,
        estado TEXT DEFAULT 'pendiente',
        total REAL,
        notas TEXT,
        fecha_creacion DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (cliente_id) REFERENCES clientes (id)
      )`);

      // Tabla de usuarios
      db.run(`CREATE TABLE IF NOT EXISTS usuarios (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT DEFAULT 'empleado' CHECK(role IN ('admin', 'empleado', 'contador')),
        nombre_completo TEXT,
        email TEXT,
        activo BOOLEAN DEFAULT 1,
        ultimo_login DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`);

      // Crear usuario admin por defecto si no existe
      db.get('SELECT COUNT(*) as count FROM usuarios WHERE role = "admin"', (err, row) => {
        if (!err && row.count === 0) {
          const defaultPassword = 'panaderia2024';
          const saltRounds = 10;
          bcrypt.hash(defaultPassword, saltRounds, (err, hash) => {
            if (!err) {
              db.run(
                'INSERT INTO usuarios (username, password_hash, role, nombre_completo, email) VALUES (?, ?, ?, ?, ?)',
                ['administrador', hash, 'admin', 'Administrador', 'admin@panaderia.com'],
                function(err) {
                  if (!err) {
                    logger.info('Usuario administrador creado - Username: administrador, Password: panaderia2024');
                  }
                }
              );
            }
          });
        }
      });

      // Tabla de productos
      db.run(`CREATE TABLE IF NOT EXISTS productos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL,
        precio REAL NOT NULL,
        descripcion TEXT
      )`);

      // Tabla de detalles de pedido
      db.run(`CREATE TABLE IF NOT EXISTS detalles_pedido (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        pedido_id INTEGER,
        producto_id INTEGER,
        cantidad INTEGER NOT NULL,
        precio_unitario REAL NOT NULL,
        subtotal REAL NOT NULL,
        FOREIGN KEY (pedido_id) REFERENCES pedidos (id),
        FOREIGN KEY (producto_id) REFERENCES productos (id)
      )`);
    });
  }
});

// Middleware de autenticación
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  
  if (!token) {
    return res.status(401).json({ error: 'Token de acceso requerido' });
  }
  
  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) {
      logger.warn(`Token inválido desde IP: ${req.ip}`);
      return res.status(403).json({ error: 'Token inválido' });
    }
    req.user = user;
    next();
  });
};

// Middleware de autorización por roles
const authorizeRole = (roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Usuario no autenticado' });
    }
    
    if (!roles.includes(req.user.role)) {
      logger.warn(`Acceso denegado para rol ${req.user.role} desde IP: ${req.ip}`);
      return res.status(403).json({ error: 'No tienes permisos para esta acción' });
    }
    
    next();
  };
};

// Esquemas de validación
const loginSchema = Joi.object({
  username: Joi.string().alphanum().min(3).max(30).required(),
  password: Joi.string().min(6).required()
});

const clienteSchema = Joi.object({
  nombre: Joi.string().min(2).max(100).required(),
  telefono: Joi.string().pattern(/^[0-9+\-\s()]+$/).max(20).allow(''),
  email: Joi.string().email().allow(''),
  direccion: Joi.string().max(200).allow('')
});

const productoSchema = Joi.object({
  nombre: Joi.string().min(2).max(100).required(),
  precio: Joi.number().positive().required(),
  descripcion: Joi.string().max(500).allow('')
});

const registerSchema = Joi.object({
  username: Joi.string().alphanum().min(3).max(30).required(),
  password: Joi.string().min(6).required(),
  nombre_completo: Joi.string().min(2).max(100).required(),
  email: Joi.string().email().required()
});

// ===== RUTAS DE AUTENTICACIÓN =====

// Login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { error } = loginSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const { username, password } = req.body;
    
    db.get(
      'SELECT * FROM usuarios WHERE username = ? AND activo = 1',
      [username],
      async (err, user) => {
        if (err) {
          logger.error('Error en login:', err);
          return res.status(500).json({ error: 'Error interno del servidor' });
        }
        
        if (!user) {
          logger.warn(`Intento de login fallido para usuario: ${username} desde IP: ${req.ip}`);
          return res.status(401).json({ error: 'Credenciales inválidas' });
        }
        
        const validPassword = await bcrypt.compare(password, user.password_hash);
        if (!validPassword) {
          logger.warn(`Contraseña incorrecta para usuario: ${username} desde IP: ${req.ip}`);
          return res.status(401).json({ error: 'Credenciales inválidas' });
        }
        
        // Actualizar último login
        db.run(
          'UPDATE usuarios SET ultimo_login = CURRENT_TIMESTAMP WHERE id = ?',
          [user.id]
        );
        
        // Generar token JWT
        const token = jwt.sign(
          { 
            id: user.id, 
            username: user.username, 
            role: user.role,
            nombre_completo: user.nombre_completo
          },
          process.env.JWT_SECRET,
          { expiresIn: process.env.SESSION_TIMEOUT || '24h' }
        );
        
        logger.info(`Login exitoso para usuario: ${username} desde IP: ${req.ip}`);
        
        res.json({
          token,
          user: {
            id: user.id,
            username: user.username,
            role: user.role,
            nombre_completo: user.nombre_completo,
            email: user.email
          }
        });
      }
    );
  } catch (error) {
    logger.error('Error en login:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// Registro de usuarios
app.post('/api/auth/register', async (req, res) => {
  try {
    const { error } = registerSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const { username, password, nombre_completo, email } = req.body;
    
    // Verificar si el usuario ya existe
    db.get(
      'SELECT * FROM usuarios WHERE username = ? OR email = ?',
      [username, email],
      async (err, existingUser) => {
        if (err) {
          logger.error('Error verificando usuario existente:', err);
          return res.status(500).json({ error: 'Error interno del servidor' });
        }
        
        if (existingUser) {
          if (existingUser.username === username) {
            return res.status(400).json({ error: 'El nombre de usuario ya está en uso' });
          }
          if (existingUser.email === email) {
            return res.status(400).json({ error: 'El correo electrónico ya está registrado' });
          }
        }
        
        // Encriptar contraseña
        const saltRounds = 10;
        const hashedPassword = await bcrypt.hash(password, saltRounds);
        
        // Crear nuevo usuario con rol 'empleado' por defecto
        db.run(
          'INSERT INTO usuarios (username, password_hash, role, nombre_completo, email, activo) VALUES (?, ?, ?, ?, ?, ?)',
          [username, hashedPassword, 'empleado', nombre_completo, email, 1],
          async function(err) {
            if (err) {
              logger.error('Error creando usuario:', err);
              return res.status(500).json({ error: 'Error interno del servidor' });
            }
            
            const newUser = {
              id: this.lastID,
              username,
              nombre_completo,
              email,
              role: 'empleado'
            };
            
            // Enviar correo de bienvenida
            try {
              const emailResult = await sendWelcomeEmail(email, nombre_completo);
              if (emailResult.success) {
                logger.info(`Usuario registrado y correo enviado: ${username}`);
              } else {
                logger.warn(`Usuario registrado pero error enviando correo: ${emailResult.error}`);
              }
            } catch (emailError) {
              logger.error('Error enviando correo de bienvenida:', emailError);
            }
            
            logger.info(`Usuario registrado: ${username} (${email}) desde IP: ${req.ip}`);
            
            res.status(201).json({
              message: 'Usuario registrado exitosamente. Se ha enviado un correo de bienvenida.',
              user: newUser
            });
          }
        );
      }
    );
  } catch (error) {
    logger.error('Error en registro:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// Verificar token
app.get('/api/auth/verify', authenticateToken, (req, res) => {
  res.json({
    valid: true,
    user: {
      id: req.user.id,
      username: req.user.username,
      role: req.user.role,
      nombre_completo: req.user.nombre_completo
    }
  });
});

// Logout (opcional - principalmente para logging)
app.post('/api/auth/logout', authenticateToken, (req, res) => {
  logger.info(`Logout para usuario: ${req.user.username} desde IP: ${req.ip}`);
  res.json({ message: 'Logout exitoso' });
});

// ===== RUTAS PROTEGIDAS =====

// Rutas para clientes
app.get('/api/clientes', authenticateToken, (req, res) => {
  db.all('SELECT * FROM clientes ORDER BY nombre', [], (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json(rows);
  });
});

app.get('/api/clientes/:id', authenticateToken, (req, res) => {
  db.get('SELECT * FROM clientes WHERE id = ?', [req.params.id], (err, row) => {
    if (err) {
      logger.error('Error obteniendo cliente:', err);
      res.status(500).json({ error: 'Error interno del servidor' });
      return;
    }
    if (!row) {
      res.status(404).json({ error: 'Cliente no encontrado' });
      return;
    }
    res.json(row);
  });
});

app.post('/api/clientes', authenticateToken, authorizeRole(['admin', 'empleado']), (req, res) => {
  const { error } = clienteSchema.validate(req.body);
  if (error) {
    return res.status(400).json({ error: error.details[0].message });
  }
  
  const { nombre, telefono, direccion, email } = req.body;

  db.run(
    'INSERT INTO clientes (nombre, telefono, direccion, email) VALUES (?, ?, ?, ?)',
    [nombre, telefono, direccion, email],
    function (err) {
      if (err) {
        logger.error('Error creando cliente:', err);
        res.status(500).json({ error: 'Error interno del servidor' });
        return;
      }
      logger.info(`Cliente creado: ${nombre} por usuario: ${req.user.username}`);
      res.json({ id: this.lastID, nombre, telefono, direccion, email });
    }
  );
});

app.put('/api/clientes/:id', authenticateToken, authorizeRole(['admin', 'empleado']), (req, res) => {
  const { error } = clienteSchema.validate(req.body);
  if (error) {
    return res.status(400).json({ error: error.details[0].message });
  }
  
  const { nombre, telefono, direccion, email } = req.body;

  db.run(
    'UPDATE clientes SET nombre = ?, telefono = ?, direccion = ?, email = ? WHERE id = ?',
    [nombre, telefono, direccion, email, req.params.id],
    function (err) {
      if (err) {
        logger.error('Error actualizando cliente:', err);
        res.status(500).json({ error: 'Error interno del servidor' });
        return;
      }
      if (this.changes === 0) {
        res.status(404).json({ error: 'Cliente no encontrado' });
        return;
      }
      logger.info(`Cliente actualizado: ${nombre} por usuario: ${req.user.username}`);
      res.json({ id: req.params.id, nombre, telefono, direccion, email });
    }
  );
});

app.delete('/api/clientes/:id', authenticateToken, authorizeRole(['admin']), (req, res) => {
  db.run('DELETE FROM clientes WHERE id = ?', [req.params.id], function (err) {
    if (err) {
      logger.error('Error eliminando cliente:', err);
      res.status(500).json({ error: 'Error interno del servidor' });
      return;
    }
    if (this.changes === 0) {
      res.status(404).json({ error: 'Cliente no encontrado' });
      return;
    }
    logger.info(`Cliente eliminado (ID: ${req.params.id}) por usuario: ${req.user.username}`);
    res.json({ message: 'Cliente eliminado' });
  });
});

// Rutas para pedidos
app.get('/api/pedidos', authenticateToken, (req, res) => {
  const { fecha, periodo } = req.query;
  
  let query = `
    SELECT p.*, c.nombre as cliente_nombre 
    FROM pedidos p 
    LEFT JOIN clientes c ON p.cliente_id = c.id 
    WHERE 1=1
  `;
  let params = [];

  if (fecha) {
    // Usar datetime() con 'localtime' para manejar zona horaria
    query += ' AND DATE(p.fecha, "localtime") = ?';
    params.push(fecha);
  }
  if (periodo) {
    query += ' AND p.periodo = ?';
    params.push(periodo);
  }

  query += ' ORDER BY p.fecha DESC, p.periodo';

  db.all(query, params, (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json(rows);
  });
});

app.get('/api/pedidos/:id', authenticateToken, (req, res) => {
  db.get(
    `SELECT p.*, c.nombre as cliente_nombre 
     FROM pedidos p 
     LEFT JOIN clientes c ON p.cliente_id = c.id 
     WHERE p.id = ?`,
    [req.params.id],
    (err, pedido) => {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      if (!pedido) {
        res.status(404).json({ error: 'Pedido no encontrado' });
        return;
      }

      // Obtener detalles del pedido
      db.all(
        `SELECT d.*, p.nombre as producto_nombre 
         FROM detalles_pedido d 
         JOIN productos p ON d.producto_id = p.id 
         WHERE d.pedido_id = ?`,
        [req.params.id],
        (err, detalles) => {
          if (err) {
            res.status(500).json({ error: err.message });
            return;
          }
          pedido.detalles = detalles;
          res.json(pedido);
        }
      );
    }
  );
});

app.post('/api/pedidos', authenticateToken, authorizeRole(['admin', 'empleado']), (req, res) => {
  const { cliente_id, fecha, periodo, estado, total, notas, detalles } = req.body;

  if (!fecha || !periodo) {
    res.status(400).json({ error: 'Fecha y periodo son obligatorios' });
    return;
  }

  db.serialize(() => {
    db.run('BEGIN TRANSACTION');

    db.run(
      'INSERT INTO pedidos (cliente_id, fecha, periodo, estado, total, notas) VALUES (?, ?, ?, ?, ?, ?)',
      [cliente_id, fecha, periodo, estado || 'pendiente', total || 0, notas],
      function (err) {
        if (err) {
          db.run('ROLLBACK');
          res.status(500).json({ error: err.message });
          return;
        }

        const pedidoId = this.lastID;

        // Si hay detalles, insertarlos
        if (detalles && detalles.length > 0) {
          const stmt = db.prepare(
            'INSERT INTO detalles_pedido (pedido_id, producto_id, cantidad, precio_unitario, subtotal) VALUES (?, ?, ?, ?, ?)'
          );

          let completedInserts = 0;
          let hasError = false;

          const insertDetail = (index) => {
            if (index >= detalles.length) {
              stmt.finalize();
              if (!hasError) {
                db.run('COMMIT', (err) => {
                  if (err) {
                    res.status(500).json({ error: err.message });
                    return;
                  }
                  res.json({
                    id: pedidoId,
                    cliente_id,
                    fecha,
                    periodo,
                    estado: estado || 'pendiente',
                    total: total || 0,
                    notas,
                  });
                });
              }
              return;
            }

            const detalle = detalles[index];
            stmt.run(
              [pedidoId, detalle.producto_id, detalle.cantidad, detalle.precio_unitario, detalle.subtotal],
              (err) => {
                if (err && !hasError) {
                  hasError = true;
                  stmt.finalize();
                  db.run('ROLLBACK');
                  res.status(500).json({ error: err.message });
                  return;
                }
                if (!hasError) {
                  insertDetail(index + 1);
                }
              }
            );
          };

          insertDetail(0);
        } else {
          db.run('COMMIT', (err) => {
            if (err) {
              res.status(500).json({ error: err.message });
              return;
            }
            res.status(201).json({
              id: pedidoId,
              cliente_id,
              fecha,
              periodo,
              estado: estado || 'pendiente',
              total: total || 0,
              notas,
            });
          });
        }
      }
    );
  });
});

app.put('/api/pedidos/:id', authenticateToken, authorizeRole(['admin', 'empleado']), (req, res) => {
  console.log(`🔄 PUT /api/pedidos/${req.params.id} - Petición recibida`);
  console.log('📥 Body recibido:', req.body);
  
  const { cliente_id, fecha, periodo, estado, total, notas, detalles } = req.body;

  if (!fecha || !periodo) {
    console.log('❌ Error: Fecha y periodo son obligatorios');
    res.status(400).json({ error: 'Fecha y periodo son obligatorios' });
    return;
  }
  
  console.log(`📝 Actualizando pedido ${req.params.id} con estado: ${estado}`);

  db.serialize(() => {
    db.run('BEGIN TRANSACTION');

    // Actualizar el pedido principal
    db.run(
      'UPDATE pedidos SET cliente_id = ?, fecha = ?, periodo = ?, estado = ?, total = ?, notas = ? WHERE id = ?',
      [cliente_id, fecha, periodo, estado, total, notas, req.params.id],
      function (err) {
        if (err) {
          db.run('ROLLBACK');
          res.status(500).json({ error: err.message });
          return;
        }
        if (this.changes === 0) {
          db.run('ROLLBACK');
          res.status(404).json({ error: 'Pedido no encontrado' });
          return;
        }

        // Si se proporcionan detalles, actualizar también los detalles
        if (detalles && Array.isArray(detalles)) {
          // Primero eliminar todos los detalles existentes
          db.run('DELETE FROM detalles_pedido WHERE pedido_id = ?', [req.params.id], (err) => {
            if (err) {
              db.run('ROLLBACK');
              res.status(500).json({ error: err.message });
              return;
            }

            // Luego insertar los nuevos detalles
            if (detalles.length > 0) {
              const stmt = db.prepare(
                'INSERT INTO detalles_pedido (pedido_id, producto_id, cantidad, precio_unitario, subtotal) VALUES (?, ?, ?, ?, ?)'
              );

              let hasError = false;

              const insertDetail = (index) => {
                if (index >= detalles.length) {
                  stmt.finalize();
                  if (!hasError) {
                    db.run('COMMIT', (err) => {
                      if (err) {
                        res.status(500).json({ error: err.message });
                        return;
                      }
                      res.json({
                        id: req.params.id,
                        cliente_id,
                        fecha,
                        periodo,
                        estado,
                        total,
                        notas,
                      });
                    });
                  }
                  return;
                }

                const detalle = detalles[index];
                stmt.run(
                  [req.params.id, detalle.producto_id, detalle.cantidad, detalle.precio_unitario, detalle.subtotal],
                  (err) => {
                    if (err && !hasError) {
                      hasError = true;
                      stmt.finalize();
                      db.run('ROLLBACK');
                      res.status(500).json({ error: err.message });
                      return;
                    }
                    if (!hasError) {
                      insertDetail(index + 1);
                    }
                  }
                );
              };

              insertDetail(0);
            } else {
              db.run('COMMIT', (err) => {
                if (err) {
                  res.status(500).json({ error: err.message });
                  return;
                }
                res.json({
                  id: req.params.id,
                  cliente_id,
                  fecha,
                  periodo,
                  estado,
                  total,
                  notas,
                });
              });
            }
          });
        } else {
          // Si no se proporcionan detalles, solo hacer commit del pedido principal
          db.run('COMMIT', (err) => {
            if (err) {
              res.status(500).json({ error: err.message });
              return;
            }
            res.json({
              id: req.params.id,
              cliente_id,
              fecha,
              periodo,
              estado,
              total,
              notas,
            });
          });
        }
      }
    );
  });
});

app.delete('/api/pedidos/:id', authenticateToken, authorizeRole(['admin']), (req, res) => {
  db.serialize(() => {
    db.run('BEGIN TRANSACTION');

    // Primero eliminar los detalles del pedido
    db.run('DELETE FROM detalles_pedido WHERE pedido_id = ?', [req.params.id], (err) => {
      if (err) {
        db.run('ROLLBACK');
        res.status(500).json({ error: err.message });
        return;
      }

      // Luego eliminar el pedido
      db.run('DELETE FROM pedidos WHERE id = ?', [req.params.id], function (err) {
        if (err) {
          db.run('ROLLBACK');
          res.status(500).json({ error: err.message });
          return;
        }

        if (this.changes === 0) {
          db.run('ROLLBACK');
          res.status(404).json({ error: 'Pedido no encontrado' });
          return;
        }

        db.run('COMMIT');
        res.json({ message: 'Pedido eliminado' });
      });
    });
  });
});

// Rutas para productos
app.get('/api/productos', authenticateToken, (req, res) => {
  db.all('SELECT * FROM productos ORDER BY nombre', [], (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json(rows);
  });
});

app.get('/api/productos/:id', authenticateToken, (req, res) => {
  db.get('SELECT * FROM productos WHERE id = ?', [req.params.id], (err, row) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    if (!row) {
      res.status(404).json({ error: 'Producto no encontrado' });
      return;
    }
    res.json(row);
  });
});

app.post('/api/productos', authenticateToken, authorizeRole(['admin', 'empleado']), (req, res) => {
  const { error } = productoSchema.validate(req.body);
  if (error) {
    return res.status(400).json({ error: error.details[0].message });
  }
  
  const { nombre, precio, descripcion } = req.body;

  db.run(
    'INSERT INTO productos (nombre, precio, descripcion) VALUES (?, ?, ?)',
    [nombre, precio, descripcion],
    function (err) {
      if (err) {
        logger.error('Error creando producto:', err);
        res.status(500).json({ error: 'Error interno del servidor' });
        return;
      }
      logger.info(`Producto creado: ${nombre} por usuario: ${req.user.username}`);
      res.json({ id: this.lastID, nombre, precio, descripcion });
    }
  );
});

app.put('/api/productos/:id', authenticateToken, authorizeRole(['admin', 'empleado']), (req, res) => {
  const { error } = productoSchema.validate(req.body);
  if (error) {
    return res.status(400).json({ error: error.details[0].message });
  }
  
  const { nombre, precio, descripcion } = req.body;

  db.run(
    'UPDATE productos SET nombre = ?, precio = ?, descripcion = ? WHERE id = ?',
    [nombre, precio, descripcion, req.params.id],
    function (err) {
      if (err) {
        logger.error('Error actualizando producto:', err);
        res.status(500).json({ error: 'Error interno del servidor' });
        return;
      }
      if (this.changes === 0) {
        res.status(404).json({ error: 'Producto no encontrado' });
        return;
      }
      logger.info(`Producto actualizado: ${nombre} por usuario: ${req.user.username}`);
      res.json({ id: req.params.id, nombre, precio, descripcion });
    }
  );
});

app.delete('/api/productos/:id', authenticateToken, authorizeRole(['admin']), (req, res) => {
  db.run('DELETE FROM productos WHERE id = ?', [req.params.id], function (err) {
    if (err) {
      logger.error('Error eliminando producto:', err);
      res.status(500).json({ error: 'Error interno del servidor' });
      return;
    }
    if (this.changes === 0) {
      res.status(404).json({ error: 'Producto no encontrado' });
      return;
    }
    logger.info(`Producto eliminado (ID: ${req.params.id}) por usuario: ${req.user.username}`);
    res.json({ message: 'Producto eliminado' });
  });
});

// ===== RUTAS DE FACTURAS =====

// Crear tabla de facturas si no existe
db.run(`
  CREATE TABLE IF NOT EXISTS facturas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    cliente_id INTEGER NOT NULL,
    numero_factura TEXT UNIQUE NOT NULL,
    fecha DATE NOT NULL,
    subtotal REAL NOT NULL DEFAULT 0,
    impuestos REAL NOT NULL DEFAULT 0,
    total REAL NOT NULL DEFAULT 0,
    estado TEXT NOT NULL DEFAULT 'pendiente',
    notas TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (cliente_id) REFERENCES clientes (id)
  )
`);

// Crear tabla de relación facturas-pedidos
db.run(`
  CREATE TABLE IF NOT EXISTS factura_pedidos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    factura_id INTEGER NOT NULL,
    pedido_id INTEGER NOT NULL,
    FOREIGN KEY (factura_id) REFERENCES facturas (id) ON DELETE CASCADE,
    FOREIGN KEY (pedido_id) REFERENCES pedidos (id)
  )
`);

// GET - Obtener todas las facturas con filtros
app.get('/api/facturas', authenticateToken, authorizeRole(['admin', 'contador']), (req, res) => {
  let query = `
    SELECT f.*, c.nombre as cliente_nombre,
           GROUP_CONCAT(fp.pedido_id) as pedidos_ids,
           COUNT(fp.pedido_id) as cantidad_pedidos
    FROM facturas f
    JOIN clientes c ON f.cliente_id = c.id
    LEFT JOIN factura_pedidos fp ON f.id = fp.factura_id
    WHERE 1=1
  `;
  const params = [];

  if (req.query.fecha) {
    query += ' AND DATE(f.fecha) = ?';
    params.push(req.query.fecha);
  }

  if (req.query.estado && req.query.estado !== 'todos') {
    query += ' AND f.estado = ?';
    params.push(req.query.estado);
  }

  query += ' GROUP BY f.id ORDER BY f.fecha DESC, f.id DESC';

  db.all(query, params, (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    
    // Convertir pedidos_ids de string a array
    const facturas = rows.map(row => ({
      ...row,
      pedidos_ids: row.pedidos_ids ? row.pedidos_ids.split(',').map(id => parseInt(id)) : []
    }));
    
    res.json(facturas);
  });
});

// GET - Obtener una factura por ID
app.get('/api/facturas/:id', authenticateToken, authorizeRole(['admin', 'contador']), (req, res) => {
  const query = `
    SELECT f.*, c.nombre as cliente_nombre, c.email as cliente_email,
           c.telefono as cliente_telefono, c.direccion as cliente_direccion
    FROM facturas f
    JOIN clientes c ON f.cliente_id = c.id
    WHERE f.id = ?
  `;
  
  db.get(query, [req.params.id], (err, row) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    if (!row) {
      res.status(404).json({ error: 'Factura no encontrada' });
      return;
    }
    res.json(row);
  });
});

// POST - Crear nueva factura
app.post('/api/facturas', authenticateToken, authorizeRole(['admin', 'contador']), (req, res) => {
  const {
    cliente_id,
    pedidos_ids,
    numero_factura,
    fecha,
    subtotal,
    impuestos,
    total,
    estado,
    notas
  } = req.body;

  // Iniciar transacción
  db.serialize(() => {
    db.run('BEGIN TRANSACTION');
    
    // Insertar factura
    const facturaQuery = `
      INSERT INTO facturas (
        cliente_id, numero_factura, fecha,
        subtotal, impuestos, total, estado, notas
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `;
    
    db.run(
      facturaQuery,
      [cliente_id, numero_factura, fecha, subtotal, impuestos, total, estado, notas],
      function (err) {
        if (err) {
          db.run('ROLLBACK');
          if (err.message.includes('UNIQUE constraint failed')) {
            res.status(400).json({ error: 'El número de factura ya existe' });
          } else {
            res.status(500).json({ error: err.message });
          }
          return;
        }
        
        const facturaId = this.lastID;
        
        // Insertar relaciones factura-pedidos
        if (pedidos_ids && pedidos_ids.length > 0) {
          const relacionQuery = 'INSERT INTO factura_pedidos (factura_id, pedido_id) VALUES (?, ?)';
          let completed = 0;
          let hasError = false;
          
          pedidos_ids.forEach(pedidoId => {
            db.run(relacionQuery, [facturaId, pedidoId], function (err) {
              if (err && !hasError) {
                hasError = true;
                db.run('ROLLBACK');
                res.status(500).json({ error: err.message });
                return;
              }
              
              completed++;
              if (completed === pedidos_ids.length && !hasError) {
                db.run('COMMIT');
                res.status(201).json({
                  id: facturaId,
                  message: 'Factura creada correctamente'
                });
              }
            });
          });
        } else {
          db.run('COMMIT');
          res.status(201).json({
            id: facturaId,
            message: 'Factura creada correctamente'
          });
        }
      }
    );
  });
});

// PUT - Actualizar factura
app.put('/api/facturas/:id', authenticateToken, authorizeRole(['admin', 'contador']), (req, res) => {
  const { id } = req.params;
  const {
    cliente_id,
    pedidos_ids,
    numero_factura,
    fecha,
    subtotal,
    impuestos,
    total,
    estado,
    notas
  } = req.body;

  // Iniciar transacción
  db.serialize(() => {
    db.run('BEGIN TRANSACTION');
    
    // Actualizar factura
    const facturaQuery = `
      UPDATE facturas SET
        cliente_id = ?, numero_factura = ?, fecha = ?,
        subtotal = ?, impuestos = ?, total = ?, estado = ?, notas = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `;
    
    db.run(
      facturaQuery,
      [cliente_id, numero_factura, fecha, subtotal, impuestos, total, estado, notas, id],
      function (err) {
        if (err) {
          db.run('ROLLBACK');
          if (err.message.includes('UNIQUE constraint failed')) {
            res.status(400).json({ error: 'El número de factura ya existe' });
          } else {
            res.status(500).json({ error: err.message });
          }
          return;
        }
        
        if (this.changes === 0) {
          db.run('ROLLBACK');
          res.status(404).json({ error: 'Factura no encontrada' });
          return;
        }
        
        // Eliminar relaciones existentes
        db.run('DELETE FROM factura_pedidos WHERE factura_id = ?', [id], function (err) {
          if (err) {
            db.run('ROLLBACK');
            res.status(500).json({ error: err.message });
            return;
          }
          
          // Insertar nuevas relaciones
          if (pedidos_ids && pedidos_ids.length > 0) {
            const relacionQuery = 'INSERT INTO factura_pedidos (factura_id, pedido_id) VALUES (?, ?)';
            let completed = 0;
            let hasError = false;
            
            pedidos_ids.forEach(pedidoId => {
              db.run(relacionQuery, [id, pedidoId], function (err) {
                if (err && !hasError) {
                  hasError = true;
                  db.run('ROLLBACK');
                  res.status(500).json({ error: err.message });
                  return;
                }
                
                completed++;
                if (completed === pedidos_ids.length && !hasError) {
                  db.run('COMMIT');
                  res.json({ message: 'Factura actualizada correctamente' });
                }
              });
            });
          } else {
            db.run('COMMIT');
            res.json({ message: 'Factura actualizada correctamente' });
          }
        });
      }
    );
  });
});

// DELETE - Eliminar factura
app.delete('/api/facturas/:id', authenticateToken, authorizeRole(['admin']), (req, res) => {
  const { id } = req.params;

  // Iniciar transacción
  db.serialize(() => {
    db.run('BEGIN TRANSACTION');
    
    // Eliminar relaciones factura-pedidos primero
    db.run('DELETE FROM factura_pedidos WHERE factura_id = ?', [id], function (err) {
      if (err) {
        db.run('ROLLBACK');
        res.status(500).json({ error: err.message });
        return;
      }
      
      // Eliminar factura
      db.run('DELETE FROM facturas WHERE id = ?', [id], function (err) {
        if (err) {
          db.run('ROLLBACK');
          res.status(500).json({ error: err.message });
          return;
        }
        
        if (this.changes === 0) {
          db.run('ROLLBACK');
          res.status(404).json({ error: 'Factura no encontrada' });
          return;
        }
        
        db.run('COMMIT');
        res.json({ message: 'Factura eliminada correctamente' });
      });
    });
  });
});

// GET - Obtener pedidos con filtros para facturación
app.get('/api/pedidos-facturacion', authenticateToken, authorizeRole(['admin', 'contador']), (req, res) => {
  let query = `
    SELECT p.*, c.nombre as cliente_nombre
    FROM pedidos p
    JOIN clientes c ON p.cliente_id = c.id
    LEFT JOIN factura_pedidos fp ON p.id = fp.pedido_id
    WHERE fp.pedido_id IS NULL
  `;
  const params = [];

  if (req.query.fechaInicio && req.query.fechaFin) {
    query += ' AND DATE(p.fecha) BETWEEN ? AND ?';
    params.push(req.query.fechaInicio, req.query.fechaFin);
  } else if (req.query.fecha) {
    query += ' AND DATE(p.fecha) = ?';
    params.push(req.query.fecha);
  }

  if (req.query.cliente && req.query.cliente !== 'todos') {
    query += ' AND p.cliente_id = ?';
    params.push(req.query.cliente);
  }

  query += ' ORDER BY p.fecha DESC, p.id DESC';

  db.all(query, params, (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json(rows);
  });
});

// Verificar configuración de correo al iniciar
verifyEmailConfig().then(result => {
  if (result.success) {
    logger.info('✅ Servicio de correo configurado correctamente');
  } else {
    logger.warn('⚠️ Problema con configuración de correo:', result.error);
    logger.warn('El registro funcionará pero no se enviarán correos de bienvenida');
  }
});

// Iniciar servidor
server = app.listen(PORT, '0.0.0.0', () => {
  const os = require('os');
  const networkInterfaces = os.networkInterfaces();
  let localIP = 'localhost';
  
  // Buscar la IP local
  for (const interfaceName in networkInterfaces) {
    const interfaces = networkInterfaces[interfaceName];
    for (const iface of interfaces) {
      if (iface.family === 'IPv4' && !iface.internal) {
        localIP = iface.address;
        break;
      }
    }
    if (localIP !== 'localhost') break;
  }
  
  console.log(`Servidor corriendo en:`);
  console.log(`  - Local:   http://localhost:${PORT}`);
  console.log(`  - Red:     http://${localIP}:${PORT}`);
  console.log(`  - Acceso externo: Configura tu router para port forwarding`);
  logger.info(`Servidor iniciado en puerto ${PORT} (0.0.0.0)`);
});

// Manejar el cierre de la aplicación
process.on('SIGINT', () => {
  db.close((err) => {
    if (err) {
      console.error(err.message);
    }
    console.log('Base de datos cerrada');
    process.exit(0);
  });
});