import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Card,
  CardContent,
  Grid,
  Typography,
  Button,
  Paper,
  Divider,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  IconButton,
  Tooltip,
  Alert,
  CircularProgress,
} from '@mui/material';
import {
  People as PeopleIcon,
  Cake as CakeIcon,
  TrendingUp as TrendingUpIcon,
  AttachMoney as MoneyIcon,
  Today as TodayIcon,
  Refresh as RefreshIcon,
  Visibility as VisibilityIcon,
  Schedule as ScheduleIcon,
} from '@mui/icons-material';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { useAuth } from '../contexts/AuthContext';

function Dashboard() {
  const navigate = useNavigate();
  const { authenticatedFetch } = useAuth();
  const [stats, setStats] = useState({
    clientes: 0,
    pedidosHoy: 0,
    pedidosMañana: 0,
    pedidosTarde: 0,
    productos: 0,
    ventasHoy: 0,
    pedidosPendientes: 0,
    pedidosCompletados: 0,
  });
  const [pedidosRecientes, setPedidosRecientes] = useState([]);
  const [productosPopulares, setProductosPopulares] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdate, setLastUpdate] = useState(new Date());

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      
      const today = new Date().toISOString().split('T')[0];
      
      // Obtener datos básicos
      const [clientesRes, pedidosHoyRes, productosRes, todosPedidosRes] = await Promise.all([
        authenticatedFetch('/api/clientes'),
        authenticatedFetch(`/api/pedidos?fecha=${today}`),
        authenticatedFetch('/api/productos'),
        authenticatedFetch('/api/pedidos')
      ]);

      const clientesData = await clientesRes.json();
      const pedidosHoyData = await pedidosHoyRes.json();
      const productosData = await productosRes.json();
      const todosPedidosData = await todosPedidosRes.json();

      const pedidosHoy = pedidosHoyData;
      const todosPedidos = todosPedidosData;
      
      // Calcular estadísticas
      const pedidosMañana = pedidosHoy.filter(p => p.periodo === 'mañana').length;
      const pedidosTarde = pedidosHoy.filter(p => p.periodo === 'tarde').length;
      const ventasHoy = pedidosHoy.reduce((sum, pedido) => sum + parseFloat(pedido.total || 0), 0);
      const pedidosPendientes = todosPedidos.filter(p => p.estado === 'pendiente').length;
      const pedidosCompletados = todosPedidos.filter(p => p.estado === 'completado').length;
      
      // Obtener pedidos recientes (últimos 5)
      const pedidosRecientesData = todosPedidos
        .sort((a, b) => new Date(b.fecha) - new Date(a.fecha))
        .slice(0, 5);
      
      // Calcular productos más populares
      const productosCount = {};
      todosPedidos.forEach(pedido => {
        if (pedido.detalles) {
          pedido.detalles.forEach(detalle => {
            const productoId = detalle.producto_id;
            productosCount[productoId] = (productosCount[productoId] || 0) + parseInt(detalle.cantidad || 0);
          });
        }
      });
      
      const productosPopularesData = productosData
        .map(producto => ({
          ...producto,
          cantidadVendida: productosCount[producto.id] || 0
        }))
        .sort((a, b) => b.cantidadVendida - a.cantidadVendida)
        .slice(0, 5);

      setStats({
        clientes: clientesData.length,
        pedidosHoy: pedidosHoy.length,
        pedidosMañana,
        pedidosTarde,
        productos: productosData.length,
        ventasHoy,
        pedidosPendientes,
        pedidosCompletados,
      });
      
      setPedidosRecientes(pedidosRecientesData);
      setProductosPopulares(productosPopularesData);
      setLastUpdate(new Date());
      
    } catch (error) {
      console.error('Error al cargar datos del dashboard:', error);
      setError('Error al cargar los datos del dashboard');
    } finally {
      setLoading(false);
    }
  }, [authenticatedFetch]);

  useEffect(() => {
    fetchData();
    
    // Actualizar datos cada 5 minutos
    const interval = setInterval(fetchData, 5 * 60 * 1000);
    
    return () => clearInterval(interval);
  }, [fetchData]);

  const cards = [
    {
      title: 'Total Clientes',
      value: stats.clientes,
      icon: <PeopleIcon fontSize="large" color="primary" />,
      action: () => navigate('/clientes'),
      color: '#1976d2',
      bgColor: '#e3f2fd',
    },
    {
      title: 'Pedidos Hoy',
      value: stats.pedidosHoy,
      icon: <TodayIcon fontSize="large" color="success" />,
      action: () => navigate('/pedidos'),
      color: '#2e7d32',
      bgColor: '#e8f5e8',
    },
    {
      title: 'Ventas Hoy',
      value: `$${stats.ventasHoy.toLocaleString()}`,
      icon: <MoneyIcon fontSize="large" color="warning" />,
      action: () => navigate('/pedidos'),
      color: '#ed6c02',
      bgColor: '#fff4e6',
    },
    {
      title: 'Total Productos',
      value: stats.productos,
      icon: <CakeIcon fontSize="large" color="secondary" />,
      action: () => navigate('/productos'),
      color: '#9c27b0',
      bgColor: '#f3e5f5',
    },
    {
      title: 'Pedidos Pendientes',
      value: stats.pedidosPendientes,
      icon: <ScheduleIcon fontSize="large" color="error" />,
      action: () => navigate('/pedidos'),
      color: '#d32f2f',
      bgColor: '#ffebee',
    },
    {
      title: 'Pedidos Completados',
      value: stats.pedidosCompletados,
      icon: <TrendingUpIcon fontSize="large" color="success" />,
      action: () => navigate('/pedidos'),
      color: '#388e3c',
      bgColor: '#e8f5e8',
    },
  ];

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress size={60} />
        <Typography variant="h6" sx={{ ml: 2 }}>Cargando dashboard...</Typography>
      </Box>
    );
  }

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4">
          Dashboard
        </Typography>
        <Box display="flex" alignItems="center" gap={2}>
          <Typography variant="body2" color="text.secondary">
            Última actualización: {format(lastUpdate, 'HH:mm:ss', { locale: es })}
          </Typography>
          <Tooltip title="Actualizar datos">
            <IconButton onClick={fetchData} disabled={loading}>
              <RefreshIcon />
            </IconButton>
          </Tooltip>
        </Box>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      <Grid container spacing={3} sx={{ mb: 4 }}>
        {cards.map((card, index) => (
          <Grid item xs={12} sm={6} md={4} key={index}>
            <Card sx={{ 
              height: '100%', 
              bgcolor: card.bgColor,
              border: `1px solid ${card.color}20`,
              '&:hover': {
                transform: 'translateY(-2px)',
                boxShadow: 3,
              },
              transition: 'all 0.3s ease-in-out'
            }}>
              <CardContent>
                <Box display="flex" justifyContent="space-between" alignItems="center">
                  <Box>
                    <Typography variant="h6" color="text.secondary">
                      {card.title}
                    </Typography>
                    <Typography variant="h3" sx={{ color: card.color, fontWeight: 'bold' }}>
                      {card.value}
                    </Typography>
                  </Box>
                  {card.icon}
                </Box>
                <Button
                  variant="contained"
                  onClick={card.action}
                  sx={{ 
                    mt: 2, 
                    bgcolor: card.color,
                    '&:hover': {
                      bgcolor: card.color,
                      opacity: 0.8
                    }
                  }}
                  startIcon={<VisibilityIcon />}
                >
                  Ver detalles
                </Button>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 3, height: '100%' }}>
            <Typography variant="h5" gutterBottom>
              Pedidos de Hoy por Período
            </Typography>
            <Divider sx={{ mb: 2 }} />

            <Grid container spacing={2}>
              <Grid item xs={12}>
                <Card sx={{ bgcolor: '#e3f2fd', mb: 2 }}>
                  <CardContent>
                    <Box display="flex" justifyContent="space-between" alignItems="center">
                      <Box>
                        <Typography variant="h6">Mañana</Typography>
                        <Typography variant="h4" color="primary">{stats.pedidosMañana}</Typography>
                      </Box>
                      <TrendingUpIcon fontSize="large" color="primary" />
                    </Box>
                    <Button
                      variant="contained"
                      color="primary"
                      onClick={() => navigate('/pedidos?periodo=mañana')}
                      sx={{ mt: 2 }}
                      size="small"
                    >
                      Ver pedidos mañana
                    </Button>
                  </CardContent>
                </Card>
              </Grid>

              <Grid item xs={12}>
                <Card sx={{ bgcolor: '#fff8e1' }}>
                  <CardContent>
                    <Box display="flex" justifyContent="space-between" alignItems="center">
                      <Box>
                        <Typography variant="h6">Tarde</Typography>
                        <Typography variant="h4" color="warning.main">{stats.pedidosTarde}</Typography>
                      </Box>
                      <TrendingUpIcon fontSize="large" color="warning" />
                    </Box>
                    <Button
                      variant="contained"
                      color="warning"
                      onClick={() => navigate('/pedidos?periodo=tarde')}
                      sx={{ mt: 2 }}
                      size="small"
                    >
                      Ver pedidos tarde
                    </Button>
                  </CardContent>
                </Card>
              </Grid>
            </Grid>
          </Paper>
        </Grid>

        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 3, height: '100%' }}>
            <Typography variant="h5" gutterBottom>
              Pedidos Recientes
            </Typography>
            <Divider sx={{ mb: 2 }} />
            
            {pedidosRecientes.length === 0 ? (
              <Typography color="text.secondary" textAlign="center" py={4}>
                No hay pedidos recientes
              </Typography>
            ) : (
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>ID</TableCell>
                      <TableCell>Cliente</TableCell>
                      <TableCell>Fecha</TableCell>
                      <TableCell>Total</TableCell>
                      <TableCell>Estado</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {pedidosRecientes.map((pedido) => (
                      <TableRow key={pedido.id} hover>
                        <TableCell>#{pedido.id}</TableCell>
                        <TableCell>{pedido.cliente_nombre || `Cliente ${pedido.cliente_id}`}</TableCell>
                        <TableCell>
                          {format(new Date(pedido.fecha), 'dd/MM/yyyy', { locale: es })}
                        </TableCell>
                        <TableCell>${parseFloat(pedido.total || 0).toLocaleString()}</TableCell>
                        <TableCell>
                          <Chip 
                            label={pedido.estado} 
                            color={pedido.estado === 'completado' ? 'success' : 
                                   pedido.estado === 'pendiente' ? 'warning' : 'default'}
                            size="small"
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
            
            <Button
              variant="outlined"
              onClick={() => navigate('/pedidos')}
              sx={{ mt: 2, width: '100%' }}
            >
              Ver todos los pedidos
            </Button>
          </Paper>
        </Grid>
      </Grid>

      <Paper sx={{ p: 3 }}>
        <Typography variant="h5" gutterBottom>
          Productos Más Populares
        </Typography>
        <Divider sx={{ mb: 2 }} />
        
        {productosPopulares.length === 0 ? (
          <Typography color="text.secondary" textAlign="center" py={4}>
            No hay datos de productos
          </Typography>
        ) : (
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Producto</TableCell>
                  <TableCell>Precio</TableCell>
                  <TableCell align="right">Cantidad Vendida</TableCell>
                  <TableCell align="right">Ingresos Totales</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {productosPopulares.map((producto) => (
                  <TableRow key={producto.id} hover>
                    <TableCell>
                      <Box>
                        <Typography variant="subtitle1" fontWeight="bold">
                          {producto.nombre}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          {producto.descripcion}
                        </Typography>
                      </Box>
                    </TableCell>
                    <TableCell>${parseFloat(producto.precio || 0).toLocaleString()}</TableCell>
                    <TableCell align="right">
                      <Chip 
                        label={producto.cantidadVendida} 
                        color={producto.cantidadVendida > 0 ? 'success' : 'default'}
                        variant={producto.cantidadVendida > 0 ? 'filled' : 'outlined'}
                      />
                    </TableCell>
                    <TableCell align="right">
                      <Typography variant="subtitle1" fontWeight="bold" color="success.main">
                        ${(parseFloat(producto.precio || 0) * producto.cantidadVendida).toLocaleString()}
                      </Typography>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
        
        <Button
          variant="outlined"
          onClick={() => navigate('/productos')}
          sx={{ mt: 2, width: '100%' }}
        >
          Ver todos los productos
        </Button>
      </Paper>
    </Box>
  );
}

export default Dashboard;