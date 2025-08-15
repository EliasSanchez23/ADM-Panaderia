import React, { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Button,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  TextField,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Snackbar,
  Alert,
  Grid,
  Card,
  CardContent,
  Chip,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
  Checkbox,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  Divider,
  Tab,
  Tabs,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete,
  Print as PrintIcon,
} from '@mui/icons-material';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { useAuth } from '../contexts/AuthContext';

function Facturas() {
  const { authenticatedFetch, isAdmin } = useAuth();
  const [facturas, setFacturas] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [pedidos, setPedidos] = useState([]);
  const [openDialog, setOpenDialog] = useState(false);
  const [currentFactura, setCurrentFactura] = useState({
    cliente_id: '',
    pedidos_ids: [],
    fecha: new Date(),
    numero_factura: '',
    subtotal: 0,
    impuestos: 0,
    total: 0,
    estado: 'pendiente',
    notas: '',
  });
  const [selectedPedidos, setSelectedPedidos] = useState([]);
  const [filtrosPedidos, setFiltrosPedidos] = useState({
    fechaInicio: new Date(),
    fechaFin: new Date(),
    cliente: '',
    periodo: 'dia' // dia, semana, mes
  });
  const [tabValue, setTabValue] = useState(0);
  const [isEditing, setIsEditing] = useState(false);
  const [snackbar, setSnackbar] = useState({
    open: false,
    message: '',
    severity: 'success',
  });
  const [filtroFecha, setFiltroFecha] = useState(new Date());
  const [filtroEstado, setFiltroEstado] = useState('todos');

  const fetchFacturas = useCallback(async () => {
    try {
      const params = {
        fecha: format(filtroFecha, 'yyyy-MM-dd'),
        estado: filtroEstado !== 'todos' ? filtroEstado : undefined,
      };
      const queryString = new URLSearchParams(params).toString();
      const response = await authenticatedFetch(`http://localhost:5000/api/facturas?${queryString}`);
      if (response.ok) {
        const data = await response.json();
        setFacturas(data);
      } else {
        throw new Error('Error al cargar facturas');
      }
    } catch (error) {
      console.error('Error al cargar facturas:', error);
      setSnackbar({
        open: true,
        message: 'Error al cargar las facturas',
        severity: 'error',
      });
    }
  }, [filtroFecha, filtroEstado, authenticatedFetch]);

  const fetchClientes = useCallback(async () => {
    try {
      const response = await authenticatedFetch('http://localhost:5000/api/clientes');
      if (response.ok) {
        const data = await response.json();
        setClientes(data);
      } else {
        throw new Error('Error al cargar clientes');
      }
    } catch (error) {
      console.error('Error fetching clientes:', error);
    }
  }, [authenticatedFetch]);

  const fetchPedidos = useCallback(async () => {
    try {
      const params = {
        fechaInicio: format(filtrosPedidos.fechaInicio, 'yyyy-MM-dd'),
        fechaFin: format(filtrosPedidos.fechaFin, 'yyyy-MM-dd'),
        cliente: filtrosPedidos.cliente || undefined,
        estado: 'completado'
      };
      const queryString = new URLSearchParams(params).toString();
      const response = await authenticatedFetch(`http://localhost:5000/api/pedidos-facturacion?${queryString}`);
      if (response.ok) {
        const data = await response.json();
        setPedidos(data.filter(p => p.estado === 'completado'));
      } else {
        throw new Error('Error al cargar pedidos');
      }
    } catch (error) {
      console.error('Error al cargar pedidos:', error);
    }
  }, [filtrosPedidos, authenticatedFetch]);

  useEffect(() => {
    fetchFacturas();
    fetchClientes();
    fetchPedidos();
  }, [fetchFacturas, fetchClientes, fetchPedidos]);
  
  useEffect(() => {
    fetchPedidos();
  }, [fetchPedidos]);

  const handleOpenDialog = (factura = null) => {
    if (factura) {
      setCurrentFactura({
        ...factura,
        fecha: new Date(factura.fecha),
        pedidos_ids: factura.pedidos_ids || []
      });
      setIsEditing(true);
    } else {
      setCurrentFactura({
        cliente_id: '',
        pedidos_ids: [],
        fecha: new Date(),
        numero_factura: generateNumeroFactura(),
        subtotal: 0,
        impuestos: 0,
        total: 0,
        estado: 'pendiente',
        notas: '',
      });
      setSelectedPedidos([]);
      setIsEditing(false);
    }
    setOpenDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
  };

  const generateNumeroFactura = () => {
    const fecha = new Date();
    const year = fecha.getFullYear();
    const month = String(fecha.getMonth() + 1).padStart(2, '0');
    const day = String(fecha.getDate()).padStart(2, '0');
    const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    return `F${year}${month}${day}${random}`;
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setCurrentFactura({
      ...currentFactura,
      [name]: value,
    });
  };

  const handlePedidoSelection = (pedidoId, isSelected) => {
    let newSelectedPedidos;
    if (isSelected) {
      newSelectedPedidos = [...selectedPedidos, pedidoId];
    } else {
      newSelectedPedidos = selectedPedidos.filter(id => id !== pedidoId);
    }
    
    setSelectedPedidos(newSelectedPedidos);
    
    // Calcular totales basados en pedidos seleccionados
    const pedidosSeleccionados = pedidos.filter(p => newSelectedPedidos.includes(p.id));
    const subtotal = pedidosSeleccionados.reduce((sum, p) => sum + (p.total || 0), 0);
    const impuestos = subtotal * 0.21; // 21% IVA
    const total = subtotal + impuestos;
    
    // Determinar cliente común (si todos los pedidos son del mismo cliente)
    const clienteIds = [...new Set(pedidosSeleccionados.map(p => p.cliente_id))];
    const clienteId = clienteIds.length === 1 ? clienteIds[0] : '';
    
    setCurrentFactura({
      ...currentFactura,
      pedidos_ids: newSelectedPedidos,
      cliente_id: clienteId,
      subtotal: subtotal,
      impuestos: impuestos,
      total: total,
    });
  };
  
  const handlePeriodoChange = (periodo) => {
    const hoy = new Date();
    let fechaInicio, fechaFin;
    
    switch (periodo) {
      case 'dia':
        fechaInicio = new Date(hoy);
        fechaFin = new Date(hoy);
        break;
      case 'semana':
        fechaInicio = new Date(hoy.getTime() - 7 * 24 * 60 * 60 * 1000);
        fechaFin = new Date(hoy);
        break;
      case 'mes':
        fechaInicio = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
        fechaFin = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0);
        break;
      default:
        fechaInicio = new Date(hoy);
        fechaFin = new Date(hoy);
    }
    
    setFiltrosPedidos({
      ...filtrosPedidos,
      periodo,
      fechaInicio,
      fechaFin
    });
  };

  const handleSubmit = async () => {
    try {
      if (!currentFactura.cliente_id || currentFactura.pedidos_ids.length === 0) {
        setSnackbar({
          open: true,
          message: 'Cliente y al menos un pedido son obligatorios',
          severity: 'error',
        });
        return;
      }

      const facturaData = {
        ...currentFactura,
        fecha: format(currentFactura.fecha, 'yyyy-MM-dd'),
      };

      let response;
      if (isEditing) {
        response = await authenticatedFetch(`http://localhost:5000/api/facturas/${currentFactura.id}`, {
          method: 'PUT',
          body: JSON.stringify(facturaData)
        });
      } else {
        response = await authenticatedFetch('http://localhost:5000/api/facturas', {
          method: 'POST',
          body: JSON.stringify(facturaData)
        });
      }

      if (response.ok) {
        setSnackbar({
          open: true,
          message: isEditing ? 'Factura actualizada correctamente' : 'Factura creada correctamente',
          severity: 'success',
        });
        fetchFacturas();
        handleCloseDialog();
      } else {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al guardar factura');
      }
    } catch (error) {
      console.error('Error al guardar factura:', error);
      setSnackbar({
        open: true,
        message: error.message || 'Error al guardar la factura',
        severity: 'error',
      });
    }
  };

  const handleDelete = async (id) => {
    if (!isAdmin) {
      setSnackbar({
        open: true,
        message: 'Solo los administradores pueden eliminar facturas',
        severity: 'error',
      });
      return;
    }
    
    if (window.confirm('¿Está seguro de eliminar esta factura?')) {
      try {
        const response = await authenticatedFetch(`http://localhost:5000/api/facturas/${id}`, {
          method: 'DELETE'
        });
        
        if (response.ok) {
          setFacturas(facturas.filter((f) => f.id !== id));
          setSnackbar({
            open: true,
            message: 'Factura eliminada correctamente',
            severity: 'success',
          });
        } else {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Error al eliminar factura');
        }
      } catch (error) {
        console.error('Error al eliminar factura:', error);
        setSnackbar({
          open: true,
          message: error.message || 'Error al eliminar la factura',
          severity: 'error',
        });
      }
    }
  };

  const handlePrint = (factura) => {
    // Implementar impresión de factura
    console.log('Imprimir factura:', factura);
  };

  const handleCloseSnackbar = () => {
    setSnackbar({ ...snackbar, open: false });
  };

  const getEstadoColor = (estado) => {
    switch (estado) {
      case 'pagada':
        return 'success';
      case 'pendiente':
        return 'warning';
      case 'vencida':
        return 'error';
      default:
        return 'default';
    }
  };

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4">Facturas</Typography>
        <Button
          variant="contained"
          color="primary"
          startIcon={<AddIcon />}
          onClick={() => handleOpenDialog()}
        >
          Nueva Factura
        </Button>
      </Box>

      {/* Filtros */}
      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Grid container spacing={2} alignItems="center">
            <Grid item xs={12} sm={4}>
              <DatePicker
                label="Fecha"
                value={filtroFecha}
                onChange={(newValue) => setFiltroFecha(newValue)}
                renderInput={(params) => <TextField {...params} fullWidth />}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <FormControl fullWidth>
                <InputLabel>Estado</InputLabel>
                <Select
                  value={filtroEstado}
                  label="Estado"
                  onChange={(e) => setFiltroEstado(e.target.value)}
                >
                  <MenuItem value="todos">Todos</MenuItem>
                  <MenuItem value="pendiente">Pendiente</MenuItem>
                  <MenuItem value="pagada">Pagada</MenuItem>
                  <MenuItem value="vencida">Vencida</MenuItem>
                </Select>
              </FormControl>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Número</TableCell>
              <TableCell>Cliente</TableCell>
              <TableCell>Fecha</TableCell>
              <TableCell align="right">Subtotal</TableCell>
              <TableCell align="right">Impuestos</TableCell>
              <TableCell align="right">Total</TableCell>
              <TableCell align="center">Estado</TableCell>
              <TableCell align="center">Acciones</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {facturas.map((factura) => (
              <TableRow key={factura.id}>
                <TableCell>{factura.numero_factura}</TableCell>
                <TableCell>{factura.cliente_nombre}</TableCell>
                <TableCell>
                  {format(new Date(factura.fecha), 'dd/MM/yyyy', { locale: es })}
                </TableCell>
                <TableCell align="right">${factura.subtotal?.toFixed(2)}</TableCell>
                <TableCell align="right">${factura.impuestos?.toFixed(2)}</TableCell>
                <TableCell align="right">${factura.total?.toFixed(2)}</TableCell>
                <TableCell align="center">
                  <Chip
                    label={factura.estado}
                    color={getEstadoColor(factura.estado)}
                    size="small"
                  />
                </TableCell>
                <TableCell align="center">
                  <IconButton
                    color="primary"
                    onClick={() => handleOpenDialog(factura)}
                    size="small"
                  >
                    <EditIcon />
                  </IconButton>
                  <IconButton
                    color="secondary"
                    onClick={() => handlePrint(factura)}
                    size="small"
                  >
                    <PrintIcon />
                  </IconButton>
                  {isAdmin && (
                        <IconButton
                          color="error"
                          onClick={() => handleDelete(factura.id)}
                          size="small"
                        >
                          <Delete />
                        </IconButton>
                      )}
                </TableCell>
              </TableRow>
            ))}
            {facturas.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} align="center">
                  No hay facturas para la fecha y estado seleccionados
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Dialog para crear/editar factura */}
      <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="lg" fullWidth>
        <DialogTitle>
          {isEditing ? 'Editar Factura' : 'Nueva Factura'}
        </DialogTitle>
        <DialogContent>
          <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 2 }}>
            <Tabs value={tabValue} onChange={(e, newValue) => setTabValue(newValue)}>
              <Tab label="Información General" />
              <Tab label="Seleccionar Pedidos" />
            </Tabs>
          </Box>
          
          {/* Tab 1: Información General */}
          {tabValue === 0 && (
            <Grid container spacing={2} sx={{ mt: 1 }}>
              <Grid item xs={12} sm={6}>
                <TextField
                  name="numero_factura"
                  label="Número de Factura"
                  value={currentFactura.numero_factura}
                  onChange={handleInputChange}
                  fullWidth
                  disabled
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <DatePicker
                  label="Fecha"
                  value={currentFactura.fecha}
                  onChange={(newValue) => setCurrentFactura({ ...currentFactura, fecha: newValue })}
                  renderInput={(params) => <TextField {...params} fullWidth />}
                />
              </Grid>
              <Grid item xs={12}>
                <FormControl fullWidth>
                  <InputLabel>Cliente</InputLabel>
                  <Select
                    value={currentFactura.cliente_id}
                    label="Cliente"
                    onChange={(e) => setCurrentFactura({ ...currentFactura, cliente_id: e.target.value })}
                    disabled={selectedPedidos.length > 0}
                  >
                    {clientes.map((cliente) => (
                      <MenuItem key={cliente.id} value={cliente.id}>
                        {cliente.nombre}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField
                  name="subtotal"
                  label="Subtotal"
                  type="number"
                  value={currentFactura.subtotal.toFixed(2)}
                  fullWidth
                  InputProps={{ readOnly: true }}
                />
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField
                  name="impuestos"
                  label="Impuestos (21%)"
                  type="number"
                  value={currentFactura.impuestos.toFixed(2)}
                  fullWidth
                  InputProps={{ readOnly: true }}
                />
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField
                  name="total"
                  label="Total"
                  type="number"
                  value={currentFactura.total.toFixed(2)}
                  fullWidth
                  InputProps={{ readOnly: true }}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth>
                  <InputLabel>Estado</InputLabel>
                  <Select
                    name="estado"
                    value={currentFactura.estado}
                    label="Estado"
                    onChange={handleInputChange}
                  >
                    <MenuItem value="pendiente">Pendiente</MenuItem>
                    <MenuItem value="pagada">Pagada</MenuItem>
                    <MenuItem value="vencida">Vencida</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12}>
                <TextField
                  name="notas"
                  label="Notas"
                  value={currentFactura.notas}
                  onChange={handleInputChange}
                  fullWidth
                  multiline
                  rows={3}
                />
              </Grid>
            </Grid>
          )}
          
          {/* Tab 2: Seleccionar Pedidos */}
          {tabValue === 1 && (
            <Box>
              {/* Filtros de período */}
              <Card sx={{ mb: 2 }}>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Filtrar Pedidos por Período
                  </Typography>
                  <Grid container spacing={2} alignItems="center">
                    <Grid item xs={12} sm={3}>
                      <FormControl fullWidth>
                        <InputLabel>Período</InputLabel>
                        <Select
                          value={filtrosPedidos.periodo}
                          label="Período"
                          onChange={(e) => handlePeriodoChange(e.target.value)}
                        >
                          <MenuItem value="dia">Hoy</MenuItem>
                          <MenuItem value="semana">Esta Semana</MenuItem>
                          <MenuItem value="mes">Este Mes</MenuItem>
                        </Select>
                      </FormControl>
                    </Grid>
                    <Grid item xs={12} sm={4}>
                      <DatePicker
                        label="Fecha Inicio"
                        value={filtrosPedidos.fechaInicio}
                        onChange={(newValue) => setFiltrosPedidos({ ...filtrosPedidos, fechaInicio: newValue })}
                        renderInput={(params) => <TextField {...params} fullWidth />}
                      />
                    </Grid>
                    <Grid item xs={12} sm={4}>
                      <DatePicker
                        label="Fecha Fin"
                        value={filtrosPedidos.fechaFin}
                        onChange={(newValue) => setFiltrosPedidos({ ...filtrosPedidos, fechaFin: newValue })}
                        renderInput={(params) => <TextField {...params} fullWidth />}
                      />
                    </Grid>
                  </Grid>
                </CardContent>
              </Card>
              
              {/* Lista de pedidos para seleccionar */}
              <Typography variant="h6" gutterBottom>
                Pedidos Disponibles ({pedidos.length})
              </Typography>
              <Paper sx={{ maxHeight: 400, overflow: 'auto' }}>
                <List>
                  {pedidos.map((pedido) => (
                    <React.Fragment key={pedido.id}>
                      <ListItem>
                        <ListItemIcon>
                          <Checkbox
                            checked={selectedPedidos.includes(pedido.id)}
                            onChange={(e) => handlePedidoSelection(pedido.id, e.target.checked)}
                          />
                        </ListItemIcon>
                        <ListItemText
                          primary={`Pedido #${pedido.id} - ${pedido.cliente_nombre}`}
                          secondary={
                            <Box>
                              <Typography variant="body2" color="text.secondary">
                                Fecha: {format(new Date(pedido.fecha), 'dd/MM/yyyy', { locale: es })}
                              </Typography>
                              <Typography variant="body2" color="text.secondary">
                                Total: ${pedido.total?.toFixed(2)}
                              </Typography>
                            </Box>
                          }
                        />
                      </ListItem>
                      <Divider />
                    </React.Fragment>
                  ))}
                  {pedidos.length === 0 && (
                    <ListItem>
                      <ListItemText
                        primary="No hay pedidos disponibles"
                        secondary="No se encontraron pedidos completados para el período seleccionado"
                      />
                    </ListItem>
                  )}
                </List>
              </Paper>
              
              {selectedPedidos.length > 0 && (
                <Box sx={{ mt: 2 }}>
                  <Typography variant="h6">
                    Resumen: {selectedPedidos.length} pedido(s) seleccionado(s)
                  </Typography>
                  <Typography variant="body1">
                    Subtotal: ${currentFactura.subtotal.toFixed(2)}
                  </Typography>
                  <Typography variant="body1">
                    Impuestos (21%): ${currentFactura.impuestos.toFixed(2)}
                  </Typography>
                  <Typography variant="h6" color="primary">
                    Total: ${currentFactura.total.toFixed(2)}
                  </Typography>
                </Box>
              )}
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog}>Cancelar</Button>
          <Button onClick={handleSubmit} variant="contained" color="primary">
            Guardar
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={handleCloseSnackbar}
      >
        <Alert
          onClose={handleCloseSnackbar}
          severity={snackbar.severity}
          sx={{ width: '100%' }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}

export default Facturas;