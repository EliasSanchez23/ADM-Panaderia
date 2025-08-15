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
  InputAdornment,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
} from '@mui/icons-material';
import { useAuth } from '../contexts/AuthContext';

function Productos() {
  const { authenticatedFetch, user, token } = useAuth();
  const [productos, setProductos] = useState([]);
  const [openDialog, setOpenDialog] = useState(false);
  const [currentProducto, setCurrentProducto] = useState({
    nombre: '',
    precio: '',
    descripcion: '',
  });
  const [isEditing, setIsEditing] = useState(false);
  const [snackbar, setSnackbar] = useState({
    open: false,
    message: '',
    severity: 'success',
  });

  const fetchProductos = useCallback(async () => {
    try {
      console.log('🔍 Iniciando carga de productos...');
      console.log('👤 Estado de autenticación:', {
        user: user ? user.username : 'No autenticado',
        token: token ? 'Token presente' : 'Sin token',
        tokenLength: token ? token.length : 0,
        localStorage: localStorage.getItem('token') ? 'Token en localStorage' : 'Sin token en localStorage'
      });
      
      if (!token) {
        console.warn('⚠️ No hay token de autenticación. El usuario debe iniciar sesión.');
        setSnackbar({
          open: true,
          message: 'Debes iniciar sesión para ver los productos. Usa: admin / admin123',
          severity: 'warning',
        });
        return;
      }
      
      const response = await authenticatedFetch('/api/productos');
      console.log('📡 Respuesta recibida:', {
        status: response.status,
        statusText: response.statusText,
        ok: response.ok
      });
      
      if (response.ok) {
        const data = await response.json();
        console.log('✅ Productos cargados:', data.length, 'productos');
        setProductos(data);
      } else {
        const errorText = await response.text();
        console.error('❌ Error en respuesta:', {
          status: response.status,
          statusText: response.statusText,
          errorText
        });
        throw new Error(`Error al cargar productos: ${response.status} - ${errorText}`);
      }
    } catch (error) {
      console.error('💥 Error al cargar productos:', error);
      setSnackbar({
        open: true,
        message: `Error al cargar los productos: ${error.message}`,
        severity: 'error',
      });
    }
  }, [authenticatedFetch, user, token]);

  useEffect(() => {
    fetchProductos();
  }, [fetchProductos]);

  const handleOpenDialog = (producto = null) => {
    if (producto) {
      setCurrentProducto(producto);
      setIsEditing(true);
    } else {
      setCurrentProducto({
        nombre: '',
        precio: '',
        descripcion: '',
      });
      setIsEditing(false);
    }
    setOpenDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setCurrentProducto({
      ...currentProducto,
      [name]: value,
    });
  };

  const handleSubmit = async () => {
    try {
      if (!currentProducto.nombre || !currentProducto.precio) {
        setSnackbar({
          open: true,
          message: 'Nombre y precio son obligatorios',
          severity: 'error',
        });
        return;
      }

      // Validar que el precio sea un número válido
      const precio = parseFloat(currentProducto.precio);
      if (isNaN(precio) || precio <= 0) {
        setSnackbar({
          open: true,
          message: 'El precio debe ser un número mayor que cero',
          severity: 'error',
        });
        return;
      }

      const productoToSave = {
        ...currentProducto,
        precio,
      };

      if (isEditing) {
        const response = await authenticatedFetch(`/api/productos/${currentProducto.id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(productoToSave),
        });
        
        if (response.ok) {
          const updatedProducto = await response.json();
          setProductos(
            productos.map((p) => (p.id === currentProducto.id ? updatedProducto : p))
          );

          setSnackbar({
            open: true,
            message: 'Producto actualizado correctamente',
            severity: 'success',
          });
        } else {
          throw new Error('Error al actualizar producto');
        }
      } else {
        const response = await authenticatedFetch('/api/productos', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(productoToSave),
        });
        
        if (response.ok) {
          const newProducto = await response.json();
          setProductos([...productos, newProducto]);

          setSnackbar({
            open: true,
            message: 'Producto creado correctamente',
            severity: 'success',
          });
        } else {
          throw new Error('Error al crear producto');
        }
      }

      handleCloseDialog();
    } catch (error) {
      console.error('Error al guardar producto:', error);
      setSnackbar({
        open: true,
        message: 'Error al guardar el producto',
        severity: 'error',
      });
    }
  };

  const handleDelete = async (id) => {
    console.log('handleDelete llamado con ID:', id);
    
    if (window.confirm('¿Está seguro de eliminar este producto?')) {
      console.log('Usuario confirmó eliminación');
      try {
        console.log('Enviando petición DELETE a:', `/api/productos/${id}`);
        const response = await authenticatedFetch(`/api/productos/${id}`, {
          method: 'DELETE',
        });
        
        if (response.ok) {
          console.log('Producto eliminado exitosamente');
          setProductos(productos.filter((p) => p.id !== id));

          setSnackbar({
            open: true,
            message: 'Producto eliminado correctamente',
            severity: 'success',
          });
        } else {
          throw new Error('Error al eliminar producto');
        }
      } catch (error) {
        console.error('Error al eliminar producto:', error);
        setSnackbar({
          open: true,
          message: 'Error al eliminar el producto',
          severity: 'error',
        });
      }
    } else {
      console.log('Usuario canceló eliminación');
    }
  };

  const handleCloseSnackbar = () => {
    setSnackbar({ ...snackbar, open: false });
  };

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4">Productos</Typography>
        <Button
          variant="contained"
          color="primary"
          startIcon={<AddIcon />}
          onClick={() => handleOpenDialog()}
        >
          Nuevo Producto
        </Button>
      </Box>

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Nombre</TableCell>
              <TableCell align="right">Precio</TableCell>
              <TableCell>Descripción</TableCell>
              <TableCell align="center">Acciones</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {productos.map((producto) => (
              <TableRow key={producto.id}>
                <TableCell>{producto.nombre}</TableCell>
                <TableCell align="right">${producto.precio.toFixed(2)}</TableCell>
                <TableCell>{producto.descripcion}</TableCell>
                <TableCell align="center">
                  <IconButton
                    color="primary"
                    onClick={() => handleOpenDialog(producto)}
                  >
                    <EditIcon />
                  </IconButton>
                  <IconButton
                    color="error"
                    onClick={() => handleDelete(producto.id)}
                  >
                    <DeleteIcon />
                  </IconButton>
                </TableCell>
              </TableRow>
            ))}
            {productos.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} align="center">
                  No hay productos registrados
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="sm" fullWidth>
        <DialogTitle>{isEditing ? 'Editar Producto' : 'Nuevo Producto'}</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            name="nombre"
            label="Nombre"
            type="text"
            fullWidth
            variant="outlined"
            value={currentProducto.nombre}
            onChange={handleInputChange}
            required
          />
          <TextField
            margin="dense"
            name="precio"
            label="Precio"
            type="number"
            fullWidth
            variant="outlined"
            value={currentProducto.precio}
            onChange={handleInputChange}
            required
            InputProps={{
              startAdornment: <InputAdornment position="start">$</InputAdornment>,
            }}
          />
          <TextField
            margin="dense"
            name="descripcion"
            label="Descripción"
            type="text"
            fullWidth
            variant="outlined"
            value={currentProducto.descripcion}
            onChange={handleInputChange}
            multiline
            rows={2}
          />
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

export default Productos;