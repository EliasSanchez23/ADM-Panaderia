import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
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
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  Grid,
  Tabs,
  Tab,
  Checkbox,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Visibility as VisibilityIcon,
  Repeat as RepeatIcon,
  LocalShipping as LocalShippingIcon,
  Restaurant as RestaurantIcon,
  CheckCircle as CheckCircleIcon,
} from '@mui/icons-material';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import axios from 'axios';
import { printStyles } from '../components/PlantillaImpresion';

function Pedidos() {
  const navigate = useNavigate();
  const location = useLocation();
  const { authenticatedFetch } = useAuth();
  const queryParams = new URLSearchParams(location.search);
  const initialPeriodo = queryParams.get('periodo') || 'todos';

  const [pedidos, setPedidos] = useState([]);
  const [clientes, setClientes] = useState([]);
  // eslint-disable-next-line no-unused-vars
  const [productos, setProductos] = useState([]);
  const [openDialog, setOpenDialog] = useState(false);
  const [currentPedido, setCurrentPedido] = useState({
    cliente_id: '',
    fecha: new Date(),
    periodo: 'mañana',
    estado: 'pendiente',
    total: 0,
    notas: '',
    detalles: [],
  });
  // eslint-disable-next-line no-unused-vars
  const [isEditing, setIsEditing] = useState(false);
  const [snackbar, setSnackbar] = useState({
    open: false,
    message: '',
    severity: 'success',
  });
  const [filtroFecha, setFiltroFecha] = useState(null);
  const [filtroPeriodo, setFiltroPeriodo] = useState(initialPeriodo);
  const [tabValue, setTabValue] = useState(initialPeriodo === 'tarde' ? 1 : 0);

  const [pedidosSeleccionados, setPedidosSeleccionados] = useState([]);
  const [seleccionarTodos, setSeleccionarTodos] = useState(false);

  const fetchPedidos = useCallback(async () => {
    try {
      // Obtener pedidos filtrados para la tabla
      let url = 'http://localhost:5000/api/pedidos';
      const params = new URLSearchParams();
      
      // Solo agregar filtro de fecha si no es null
      if (filtroFecha) {
        const fechaFormateada = format(filtroFecha, 'yyyy-MM-dd');
        params.append('fecha', fechaFormateada);
      }
      
      // Solo agregar filtro de período si no es 'todos'
      if (filtroPeriodo !== 'todos') {
        params.append('periodo', filtroPeriodo);
      }
      
      if (params.toString()) {
        url += '?' + params.toString();
      }
      
      const response = await authenticatedFetch(url);
      if (response.ok) {
        const data = await response.json();
        setPedidos(data);
      } else {
        throw new Error('Error al cargar pedidos');
      }
    } catch (error) {
      console.error('Error al cargar pedidos:', error);
      setSnackbar({
        open: true,
        message: 'Error al cargar los pedidos',
        severity: 'error',
      });
    }
  }, [filtroFecha, filtroPeriodo, authenticatedFetch]);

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
      console.error('Error al cargar clientes:', error);
    }
  }, [authenticatedFetch]);

  const fetchProductos = useCallback(async () => {
    try {
      const response = await authenticatedFetch('http://localhost:5000/api/productos');
      if (response.ok) {
        const data = await response.json();
        setProductos(data);
      } else {
        throw new Error('Error al cargar productos');
      }
    } catch (error) {
      console.error('Error al cargar productos:', error);
    }
  }, [authenticatedFetch]);

  useEffect(() => {
    fetchPedidos();
    fetchClientes();
    fetchProductos();
  }, [filtroFecha, filtroPeriodo, fetchPedidos, fetchClientes, fetchProductos]);

  const handleOpenDialog = (pedido = null) => {
    if (pedido) {
      // Redirigir a la página de edición de pedido
      navigate(`/pedidos/${pedido.id}/edit`);
    } else {
      // Redirigir a la página de nuevo pedido
      navigate('/pedidos/nuevo');
    }
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setCurrentPedido({
      ...currentPedido,
      [name]: value,
    });
  };

  const handleDateChange = (newDate) => {
    setCurrentPedido({
      ...currentPedido,
      fecha: newDate,
    });
  };

  const handleSubmit = async () => {
    try {
      if (!currentPedido.cliente_id) {
        setSnackbar({
          open: true,
          message: 'Debe seleccionar un cliente',
          severity: 'error',
        });
        return;
      }

      const pedidoToSave = {
        ...currentPedido,
        fecha: format(currentPedido.fecha, 'yyyy-MM-dd'),
      };

      if (isEditing) {
        const response = await authenticatedFetch(`http://localhost:5000/api/pedidos/${currentPedido.id}`, {
          method: 'PUT',
          body: JSON.stringify(pedidoToSave)
        });
        if (!response.ok) throw new Error('Error al actualizar pedido');
        fetchPedidos(); // Recargar pedidos para obtener los datos actualizados

        setSnackbar({
          open: true,
          message: 'Pedido actualizado correctamente',
          severity: 'success',
        });
      } else {
        const response = await authenticatedFetch('http://localhost:5000/api/pedidos', {
          method: 'POST',
          body: JSON.stringify(pedidoToSave)
        });
        if (!response.ok) throw new Error('Error al crear pedido');
        fetchPedidos(); // Recargar pedidos para obtener el nuevo con todos los datos

        setSnackbar({
          open: true,
          message: 'Pedido creado correctamente',
          severity: 'success',
        });
      }

      handleCloseDialog();
    } catch (error) {
      console.error('Error al guardar pedido:', error);
      setSnackbar({
        open: true,
        message: 'Error al guardar el pedido',
        severity: 'error',
      });
    }
   };

  const handlePrint = async (pedido, tipo) => {
    try {
      // Obtener los detalles completos del pedido
      const response = await axios.get(`http://localhost:5000/api/pedidos/${pedido.id}`);
      const pedidoCompleto = response.data;

      // Crear iframe oculto para impresión
      const iframe = document.createElement('iframe');
      iframe.style.position = 'absolute';
      iframe.style.top = '-9999px';
      iframe.style.left = '-9999px';
      iframe.style.width = '1px';
      iframe.style.height = '1px';
      document.body.appendChild(iframe);

      // Escribir contenido en el iframe
      const iframeDoc = iframe.contentDocument || iframe.contentWindow.document;
      iframeDoc.open();
      iframeDoc.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>Impresión - ${tipo === 'repartidor' ? 'Hoja de Reparto' : 'Hoja de Producción'}</title>
            <style>${printStyles}</style>
          </head>
          <body>
            ${tipo === 'repartidor' ? renderPlantillaRepartidor(pedidoCompleto) : renderPlantillaPreparador(pedidoCompleto)}
          </body>
        </html>
      `);
      iframeDoc.close();

      // Esperar a que se cargue el contenido
      iframe.onload = () => {
        try {
          // Imprimir desde el iframe
          iframe.contentWindow.focus();
          iframe.contentWindow.print();
          
          // Limpiar después de un tiempo
          setTimeout(() => {
            document.body.removeChild(iframe);
          }, 1000);
        } catch (printError) {
          console.error('Error al imprimir desde iframe:', printError);
          document.body.removeChild(iframe);
        }
      };
      
      setSnackbar({
        open: true,
        message: 'Impresión enviada correctamente',
        severity: 'success',
      });
    } catch (error) {
      console.error('Error al imprimir:', error);
      setSnackbar({
        open: true,
        message: 'Error al generar la impresión',
        severity: 'error',
      });
    }
  };

  const renderPlantillaRepartidor = (pedido) => {
    return `
      <div class="print-template">
        <div class="header">
          <h1>HOJA DE REPARTO</h1>
          <div class="order-info">
            <p><strong>Pedido #:</strong> ${pedido.id}</p>
            <p><strong>Fecha:</strong> ${format(new Date(pedido.fecha), 'dd/MM/yyyy', { locale: es })}</p>
            <p><strong>Período:</strong> ${pedido.periodo}</p>
          </div>
        </div>
        
        <div class="client-info">
          <h2>INFORMACIÓN DEL CLIENTE</h2>
          <p><strong>Cliente:</strong> ${pedido.cliente_nombre}</p>
          <p><strong>Dirección:</strong> ${pedido.direccion || 'No especificada'}</p>
          <p><strong>Teléfono:</strong> ${pedido.telefono || 'No especificado'}</p>
        </div>
        
        <div class="products">
          <h2>PRODUCTOS A ENTREGAR</h2>
          <table>
            <thead>
              <tr>
                <th>Producto</th>
                <th>Cant.</th>
                <th>Precio Unit.</th>
                <th>Subtotal</th>
              </tr>
            </thead>
            <tbody>
              ${pedido.detalles.map(detalle => `
                <tr>
                  <td>${detalle.producto_nombre}</td>
                  <td>${detalle.cantidad}</td>
                  <td>$${detalle.precio_unitario.toFixed(2)}</td>
                  <td>$${detalle.subtotal.toFixed(2)}</td>
                </tr>
              `).join('')}
            </tbody>
            <tfoot>
              <tr>
                <td colspan="3"><strong>TOTAL:</strong></td>
                <td><strong>$${pedido.total.toFixed(2)}</strong></td>
              </tr>
            </tfoot>
          </table>
        </div>
        
        <div class="notes">
          <h2>NOTAS ESPECIALES</h2>
          <p>${pedido.notas || 'Sin notas especiales'}</p>
        </div>
        
        <div class="signature">
          <div class="signature-box">
            <p>Firma del Cliente:</p>
            <div class="signature-line"></div>
          </div>
          <div class="signature-box">
            <p>Firma del Repartidor:</p>
            <div class="signature-line"></div>
          </div>
        </div>
      </div>
    `;
  };

  const renderPlantillaPreparador = (pedido) => {
    return `
      <div class="print-template">
        <div class="header">
          <h1>HOJA DE PRODUCCIÓN</h1>
          <div class="order-info">
            <p><strong>Pedido #:</strong> ${pedido.id}</p>
            <p><strong>Fecha:</strong> ${format(new Date(pedido.fecha), 'dd/MM/yyyy', { locale: es })}</p>
            <p><strong>Período:</strong> ${pedido.periodo}</p>
            <p><strong>Cliente:</strong> ${pedido.cliente_nombre}</p>
          </div>
        </div>
        
        <div class="products">
          <h2>PRODUCTOS A PREPARAR</h2>
          <table>
            <thead>
              <tr>
                <th>Producto</th>
                <th>Cantidad</th>
                <th>Notas</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              ${pedido.detalles.map(detalle => `
                <tr>
                  <td>${detalle.producto_nombre}</td>
                  <td class="cantidad">${detalle.cantidad}</td>
                  <td>${detalle.notas || '-'}</td>
                  <td class="checkbox">☐</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
        
        <div class="notes">
          <h2>INSTRUCCIONES ESPECIALES</h2>
          <p>${pedido.notas || 'Sin instrucciones especiales'}</p>
        </div>
        
        <div class="checklist">
          <h2>CONTROL DE CALIDAD</h2>
          <div class="checklist-item">☐ Productos verificados</div>
          <div class="checklist-item">☐ Cantidades correctas</div>
          <div class="checklist-item">☐ Empaque adecuado</div>
          <div class="checklist-item">☐ Listo para entrega</div>
        </div>
        
        <div class="signature">
          <div class="signature-box">
            <p>Preparado por:</p>
            <div class="signature-line"></div>
            <p>Fecha: ___/___/______</p>
          </div>
        </div>
      </div>
    `;
   };

  const handlePrintPlanillaDiaria = async (tipo) => {
    try {
      // Filtrar pedidos según el estado actual de los filtros
      const pedidosFiltrados = pedidos.filter(pedido => {
        if (!pedido.fecha) return false;
        
        const fechaPedidoDate = new Date(pedido.fecha);
        if (isNaN(fechaPedidoDate)) return false;
        
        // Si hay filtro de fecha, aplicarlo
        if (filtroFecha) {
          const fechaPedido = format(fechaPedidoDate, 'yyyy-MM-dd');
          const fechaFiltro = format(new Date(filtroFecha), 'yyyy-MM-dd');
          if (fechaPedido !== fechaFiltro) return false;
        }
        
        // Aplicar filtro de período
        const periodoMatch = filtroPeriodo === 'todos' || pedido.periodo === filtroPeriodo;
        return periodoMatch;
      });

      if (pedidosFiltrados.length === 0) {
        setSnackbar({
          open: true,
          message: 'No hay pedidos para imprimir en la fecha y período seleccionados',
          severity: 'warning',
        });
        return;
      }

      // Obtener detalles completos de todos los pedidos
      const pedidosCompletos = await Promise.all(
        pedidosFiltrados.map(async (pedido) => {
          const response = await axios.get(`http://localhost:5000/api/pedidos/${pedido.id}`);
          return response.data;
        })
      );

      // Crear iframe oculto para impresión
      const iframe = document.createElement('iframe');
      iframe.style.position = 'absolute';
      iframe.style.top = '-9999px';
      iframe.style.left = '-9999px';
      iframe.style.width = '1px';
      iframe.style.height = '1px';
      document.body.appendChild(iframe);

      // Escribir contenido en el iframe
      const iframeDoc = iframe.contentDocument || iframe.contentWindow.document;
      iframeDoc.open();
      iframeDoc.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>Planilla ${tipo === 'repartidor' ? 'de Reparto' : 'de Producción'} - ${format(filtroFecha, 'dd/MM/yyyy', { locale: es })}</title>
            <style>${printStyles}</style>
          </head>
          <body>
            ${tipo === 'repartidor' ? renderPlanillaRepartoDiaria(pedidosCompletos) : renderPlanillaProduccionDiaria(pedidosCompletos)}
          </body>
        </html>
      `);
      iframeDoc.close();

      // Esperar a que se cargue el contenido
      iframe.onload = () => {
        try {
          // Imprimir desde el iframe
          iframe.contentWindow.focus();
          iframe.contentWindow.print();
          
          // Limpiar después de un tiempo
          setTimeout(() => {
            document.body.removeChild(iframe);
          }, 1000);
        } catch (printError) {
          console.error('Error al imprimir desde iframe:', printError);
          document.body.removeChild(iframe);
        }
      };
      
      setSnackbar({
        open: true,
        message: 'Planilla diaria enviada a impresión correctamente',
        severity: 'success',
      });
    } catch (error) {
      console.error('Error al imprimir planilla diaria:', error);
      setSnackbar({
        open: true,
        message: 'Error al generar la planilla diaria',
        severity: 'error',
      });
    }
  };

  const renderPlanillaRepartoDiaria = (pedidos) => {
    const totalGeneral = pedidos.reduce((sum, pedido) => sum + pedido.total, 0);
    const fechaFormateada = filtroFecha && !isNaN(new Date(filtroFecha)) ? format(new Date(filtroFecha), 'dd/MM/yyyy', { locale: es }) : 'Todas las fechas';
    
    return `
      <div class="print-template">
        <div class="header">
          <h1>PLANILLA DE REPARTO DIARIA</h1>
          <div class="order-info">
            <p><strong>Fecha:</strong> ${fechaFormateada}</p>
            <p><strong>Período:</strong> ${filtroPeriodo === 'todos' ? 'Mañana y Tarde' : filtroPeriodo.charAt(0).toUpperCase() + filtroPeriodo.slice(1)}</p>
            <p><strong>Total de Pedidos:</strong> ${pedidos.length}</p>
            <p><strong>Total General:</strong> $${totalGeneral.toFixed(2)}</p>
          </div>
        </div>
        
        <div class="orders-summary">
          <h2>RESUMEN DE ENTREGAS</h2>
          <table>
            <thead>
              <tr>
                <th>Pedido #</th>
                <th>Cliente</th>
                <th>Dirección</th>
                <th>Teléfono</th>
                <th>Período</th>
                <th>Total</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              ${pedidos.map(pedido => `
                <tr>
                  <td>${pedido.id}</td>
                  <td>${pedido.cliente_nombre}</td>
                  <td>${pedido.direccion || 'No especificada'}</td>
                  <td>${pedido.telefono || 'No especificado'}</td>
                  <td>${pedido.periodo}</td>
                  <td>$${pedido.total.toFixed(2)}</td>
                  <td>☐</td>
                </tr>
              `).join('')}
            </tbody>
            <tfoot>
              <tr>
                <td colspan="5"><strong>TOTAL GENERAL:</strong></td>
                <td><strong>$${totalGeneral.toFixed(2)}</strong></td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>
        
        <div class="products-summary">
          <h2>PRODUCTOS POR ENTREGAR</h2>
          <table>
            <thead>
              <tr>
                <th>Producto</th>
                <th>Cantidad Total</th>
                <th>Pedidos</th>
              </tr>
            </thead>
            <tbody>
              ${getProductosSummary(pedidos).map(producto => `
                <tr>
                  <td>${producto.nombre}</td>
                  <td>${producto.cantidadTotal}</td>
                  <td>${producto.pedidos.join(', ')}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
        
        <div class="signature">
          <div class="signature-box">
            <p>Repartidor:</p>
            <div class="signature-line"></div>
            <p>Fecha: ___/___/______</p>
          </div>
          <div class="signature-box">
            <p>Supervisor:</p>
            <div class="signature-line"></div>
            <p>Hora de salida: ___:___</p>
          </div>
        </div>
      </div>
    `;
  };

  const renderPlanillaProduccionDiaria = (pedidos) => {
    const fechaFormateada = filtroFecha && !isNaN(new Date(filtroFecha)) ? format(new Date(filtroFecha), 'dd/MM/yyyy', { locale: es }) : 'Todas las fechas';
    
    // Obtener solo productos de ciabatta, dobladas, empanadas, valdiviano y amarillo
    const todosLosProductos = new Set();
    pedidos.forEach(pedido => {
      pedido.detalles.forEach(detalle => {
        const nombreProducto = detalle.producto_nombre.toLowerCase();
        if (nombreProducto.includes('ciabatta') || 
            nombreProducto.includes('dobla') || 
            nombreProducto.includes('empanada') ||
            nombreProducto.includes('valdiviano') ||
            nombreProducto.includes('amarillo')) {
          todosLosProductos.add(detalle.producto_nombre);
        }
      });
    });
    
    const productosArray = Array.from(todosLosProductos).sort();
    
    // Crear matriz de datos: cliente -> producto -> cantidad (solo productos filtrados)
    const matrizDatos = {};
    pedidos.forEach(pedido => {
      pedido.detalles.forEach(detalle => {
        const nombreProducto = detalle.producto_nombre.toLowerCase();
        if (nombreProducto.includes('ciabatta') || 
            nombreProducto.includes('dobla') || 
            nombreProducto.includes('empanada') ||
            nombreProducto.includes('valdiviano') ||
            nombreProducto.includes('amarillo')) {
          
          if (!matrizDatos[pedido.cliente_nombre]) {
            matrizDatos[pedido.cliente_nombre] = {};
          }
          
          const producto = detalle.producto_nombre;
          if (!matrizDatos[pedido.cliente_nombre][producto]) {
            matrizDatos[pedido.cliente_nombre][producto] = 0;
          }
          matrizDatos[pedido.cliente_nombre][producto] += detalle.cantidad;
        }
      });
    });
    
    const clientes = Object.keys(matrizDatos).sort();
    
    // Calcular totales por producto
    const totalesProductos = {};
    productosArray.forEach(producto => {
      totalesProductos[producto] = clientes.reduce((sum, cliente) => {
        return sum + (matrizDatos[cliente][producto] || 0);
      }, 0);
    });
    
    // Calcular kilos de dobladas y empanadas por período
    const calcularKilosDobladas = (periodo) => {
      const pedidosPeriodo = pedidos.filter(p => periodo === 'todos' || p.periodo === periodo);
      let totalDobladas = 0;
      
      pedidosPeriodo.forEach(pedido => {
        pedido.detalles.forEach(detalle => {
          if (detalle.producto_nombre.toLowerCase().includes('dobla')) {
            totalDobladas += detalle.cantidad;
          }
        });
      });
      
      return {
        total: totalDobladas,
        latas: (totalDobladas / 3.8).toFixed(2)
      };
    };
    

    
    const dobladasMañana = calcularKilosDobladas('mañana');
    const dobladasTarde = calcularKilosDobladas('tarde');
    const dobladasTotal = calcularKilosDobladas('todos');
    

    

    
    return `
      <div class="print-template" style="font-size: 14px; max-width: 297mm; margin: 0 auto; padding: 25px; background: white;">
        <!-- ENCABEZADO DE PRODUCCIÓN -->
        <div class="produccion-header" style="border: 3px solid #2c3e50; padding: 20px; margin-bottom: 25px; background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%);">
          <div style="display: flex; justify-content: space-between; align-items: flex-start;">
            <div class="empresa-info" style="flex: 1;">
              <h1 style="margin: 0; font-size: 26px; font-weight: bold; color: #2c3e50; text-shadow: 1px 1px 2px rgba(0,0,0,0.1);">PANADERÍA ARTESANAL</h1>
              <p style="margin: 8px 0; font-size: 14px; color: #495057; font-weight: 500;">📍 Dirección: Altamira 70, La Florida</p>
              <p style="margin: 8px 0; font-size: 14px; color: #495057; font-weight: 500;">📞 Teléfono: +56 9 1234 5678</p>
              <p style="margin: 8px 0; font-size: 14px; color: #495057; font-weight: 500;">✉️ Email: contacto@panaderia.cl</p>
            </div>
            <div class="produccion-datos" style="text-align: right; border: 2px solid #27ae60; padding: 15px; background: linear-gradient(135deg, #d4edda 0%, #c3e6cb 100%); border-radius: 8px;">
              <h2 style="margin: 0; font-size: 20px; color: #155724; font-weight: bold; text-shadow: 1px 1px 2px rgba(0,0,0,0.1);">📋 PLANILLA DE PRODUCCIÓN</h2>
              <p style="margin: 8px 0; font-size: 14px; color: #155724; font-weight: 600;">📅 Fecha: ${fechaFormateada}</p>
              <p style="margin: 8px 0; font-size: 14px; color: #155724; font-weight: 600;">⏰ Período: ${filtroPeriodo === 'todos' ? 'Mañana y Tarde' : filtroPeriodo.charAt(0).toUpperCase() + filtroPeriodo.slice(1)}</p>
            </div>
          </div>
        </div>
        
        <!-- DATOS DEL CLIENTE -->
        <div class="cliente-info" style="border: 1px solid #ddd; padding: 10px; margin-bottom: 15px; background: #f9f9f9;">
          <h3 style="margin: 0 0 8px 0; font-size: 14px; color: #2c3e50;">DATOS DE PRODUCCIÓN</h3>
          <p style="margin: 3px 0; font-size: 11px;"><strong>Fecha de Producción:</strong> ${fechaFormateada}</p>
          <p style="margin: 3px 0; font-size: 11px;"><strong>Tipo de Documento:</strong> Planilla de Producción Diaria</p>
          <p style="margin: 3px 0; font-size: 11px;"><strong>Estado:</strong> En Proceso</p>
        </div>
        
        <!-- DETALLE DE PRODUCTOS -->
        <div class="tabla-productos" style="margin: 25px 0;">
          <h3 style="margin: 0 0 15px 0; font-size: 18px; color: #2c3e50; border-bottom: 3px solid #3498db; padding-bottom: 8px; text-shadow: 1px 1px 2px rgba(0,0,0,0.1);">🍞 MATRIZ DE PRODUCCIÓN POR CLIENTE</h3>
        </div>
        
        <table class="produccion-table" style="width: 100%; border-collapse: collapse; margin: 20px 0; font-size: 13px; border: 2px solid #2c3e50; box-shadow: 0 4px 8px rgba(0,0,0,0.1);">
          <thead>
            <tr style="background: linear-gradient(135deg, #2c3e50 0%, #34495e 100%); color: white;">
              <th style="border: 2px solid #2c3e50; padding: 12px; text-align: left; font-weight: bold; font-size: 14px;">👥 CLIENTE</th>
               ${productosArray.map(producto => {
                 return `<th style="border: 2px solid #2c3e50; padding: 12px; text-align: center; font-weight: bold; font-size: 14px; background: linear-gradient(135deg, #3498db 0%, #2980b9 100%); color: white;">🥖 ${producto}</th>`;
               }).join('')}
               <th style="border: 2px solid #2c3e50; padding: 12px; text-align: center; font-weight: bold; font-size: 14px; background: linear-gradient(135deg, #e74c3c 0%, #c0392b 100%); color: white;">📊 TOTAL</th>
            </tr>
          </thead>
          <tbody>
            ${clientes.map(cliente => {
              const totalCliente = productosArray.reduce((sum, producto) => {
                return sum + (matrizDatos[cliente][producto] || 0);
              }, 0);
              
              return `
                <tr style="${clientes.indexOf(cliente) % 2 === 0 ? 'background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%);' : 'background: white;'}">
                  <td style="border: 2px solid #2c3e50; padding: 12px; font-weight: bold; background: linear-gradient(135deg, #d4edda 0%, #c3e6cb 100%); color: #155724; font-size: 14px;">🏪 ${cliente}</td>
                  ${productosArray.map(producto => {
                    const cantidad = matrizDatos[cliente][producto] || 0;
                    return `<td style="border: 2px solid #2c3e50; padding: 12px; text-align: center; font-size: 13px; font-weight: 500;">${cantidad > 0 ? cantidad : '-'}</td>`;
                  }).join('')}
                  <td style="border: 2px solid #2c3e50; padding: 12px; text-align: center; font-weight: bold; background: linear-gradient(135deg, #fff3cd 0%, #ffeaa7 100%); color: #856404; font-size: 14px;">${totalCliente}</td>
                </tr>
              `;
            }).join('')}
            <tr style="background: linear-gradient(135deg, #2c3e50 0%, #1a252f 100%); color: white; font-weight: bold; border: 3px solid #e74c3c;">
              <td style="border: 2px solid #e74c3c; padding: 15px; text-align: center; font-weight: bold; font-size: 16px; background: linear-gradient(135deg, #e74c3c 0%, #c0392b 100%);">🎯 TOTAL GENERAL</td>
              ${productosArray.map(producto => {
                return `<td style="border: 2px solid #e74c3c; padding: 15px; text-align: center; font-weight: bold; font-size: 15px; background: linear-gradient(135deg, #f39c12 0%, #e67e22 100%);">${totalesProductos[producto]}</td>`;
              }).join('')}
              <td style="border: 2px solid #e74c3c; padding: 15px; text-align: center; font-weight: bold; background: linear-gradient(135deg, #e74c3c 0%, #c0392b 100%); font-size: 18px; color: white;">🔥 ${clientes.reduce((sum, cliente) => {
                return sum + productosArray.reduce((clienteSum, producto) => {
                  return clienteSum + (matrizDatos[cliente][producto] || 0);
                }, 0);
              }, 0)}</td>
            </tr>
          </tbody>
        </table>
        

        
        <div class="resumen-productos" style="margin: 25px 0; padding: 20px; background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%); border: 3px solid #3498db; border-radius: 12px; box-shadow: 0 6px 12px rgba(0,0,0,0.1);">
          <h3 style="margin-bottom: 20px; color: #2c3e50; text-align: center; border-bottom: 3px solid #3498db; padding-bottom: 12px; font-size: 20px; text-shadow: 1px 1px 2px rgba(0,0,0,0.1);">⚙️ CÁLCULOS DE PRODUCCIÓN</h3>
          
          <div class="calculo-dobladas" style="background: linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%); padding: 20px; border-radius: 12px; border: 3px solid #27ae60; margin-bottom: 20px; box-shadow: 0 4px 8px rgba(0,0,0,0.1);">
            <h4 style="margin: 0 0 15px 0; color: #155724; text-align: center; font-size: 18px; background: linear-gradient(135deg, #d4edda 0%, #c3e6cb 100%); padding: 10px; border-radius: 8px; text-shadow: 1px 1px 2px rgba(0,0,0,0.1);">🥖 CÁLCULO DE LATAS - DOBLADAS</h4>
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 15px;">
              ${filtroPeriodo === 'todos' || filtroPeriodo === 'mañana' ? `
                <div style="text-align: center; padding: 15px; background: linear-gradient(135deg, #fff3cd 0%, #ffeaa7 100%); border-radius: 8px; border: 2px solid #f39c12; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                  <strong style="color: #856404; font-size: 16px;">🌅 MAÑANA</strong><br>
                  <span style="color: #495057; font-size: 14px;">Total dobladas: ${dobladasMañana.total}</span><br>
                  <span style="font-size: 20px; font-weight: bold; color: #27ae60;">${dobladasMañana.latas} latas</span><br>
                  <small style="color: #6c757d;">(÷ 3.8)</small>
                </div>
              ` : ''}
              ${filtroPeriodo === 'todos' || filtroPeriodo === 'tarde' ? `
                <div style="text-align: center; padding: 15px; background: linear-gradient(135deg, #d1ecf1 0%, #bee5eb 100%); border-radius: 8px; border: 2px solid #17a2b8; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                  <strong style="color: #0c5460; font-size: 16px;">🌆 TARDE</strong><br>
                  <span style="color: #495057; font-size: 14px;">Total dobladas: ${dobladasTarde.total}</span><br>
                  <span style="font-size: 20px; font-weight: bold; color: #f39c12;">${dobladasTarde.latas} latas</span><br>
                  <small style="color: #6c757d;">(÷ 3.8)</small>
                </div>
              ` : ''}
              ${filtroPeriodo === 'todos' ? `
                <div style="text-align: center; padding: 15px; background: linear-gradient(135deg, #f8d7da 0%, #f5c6cb 100%); border-radius: 8px; border: 2px solid #e74c3c; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                  <strong style="color: #721c24; font-size: 16px;">🎯 TOTAL GENERAL</strong><br>
                  <span style="color: #495057; font-size: 14px;">Total dobladas: ${dobladasTotal.total}</span><br>
                  <span style="font-size: 22px; font-weight: bold; color: #e74c3c;">${dobladasTotal.latas} latas</span><br>
                  <small style="color: #6c757d;">(÷ 3.8)</small>
                </div>
              ` : ''}
            </div>
          </div>
          

        </div>
        
        <!-- PIE DE FACTURA -->
        <div class="pie-factura" style="margin-top: 30px; border-top: 2px solid #333; padding-top: 15px;">

          

          

        </div>
      </div>
    `;
  };

  const getProductosSummary = (pedidos) => {
    const productosMap = new Map();
    
    pedidos.forEach(pedido => {
      pedido.detalles.forEach(detalle => {
        const key = detalle.producto_nombre;
        if (productosMap.has(key)) {
          const existing = productosMap.get(key);
          existing.cantidadTotal += detalle.cantidad;
          existing.pedidos.push(`#${pedido.id}`);
        } else {
          productosMap.set(key, {
            nombre: detalle.producto_nombre,
            cantidadTotal: detalle.cantidad,
            pedidos: [`#${pedido.id}`]
          });
        }
      });
    });
    
    return Array.from(productosMap.values()).sort((a, b) => a.nombre.localeCompare(b.nombre));
  };

  const handleDelete = async (id) => {
    if (window.confirm('¿Está seguro de eliminar este pedido?')) {
      try {
        const response = await authenticatedFetch(`http://localhost:5000/api/pedidos/${id}`, {
          method: 'DELETE'
        });
        if (!response.ok) throw new Error('Error al eliminar pedido');
        fetchPedidos(); // Recargar pedidos después de eliminar

        setSnackbar({
          open: true,
          message: 'Pedido eliminado correctamente',
          severity: 'success',
        });
      } catch (error) {
        console.error('Error al eliminar pedido:', error);
        setSnackbar({
          open: true,
          message: 'Error al eliminar el pedido',
          severity: 'error',
        });
      }
    }
  };



  // Funciones para manejo de selección
  const handleSeleccionarPedido = (pedidoId) => {
    console.log('🔘 Seleccionando/deseleccionando pedido:', pedidoId);
    setPedidosSeleccionados(prev => {
      const newSelection = prev.includes(pedidoId) 
        ? prev.filter(id => id !== pedidoId)
        : [...prev, pedidoId];
      console.log('🔘 Nueva selección:', newSelection);
      return newSelection;
    });
  };

  const handleSeleccionarTodos = () => {
    console.log('🔘 Función seleccionar todos iniciada');
    console.log('🔘 Estado actual seleccionarTodos:', seleccionarTodos);
    if (seleccionarTodos) {
      console.log('🔘 Deseleccionando todos');
      setPedidosSeleccionados([]);
      setSeleccionarTodos(false);
    } else {
      console.log('🔘 Seleccionando todos');
      const pedidosPendientes = pedidos.filter(p => p.estado === 'pendiente' || p.estado === 'en_proceso');
      console.log('🔘 Pedidos pendientes encontrados:', pedidosPendientes.length);
      const idsPendientes = pedidosPendientes.map(p => p.id);
      console.log('🔘 IDs de pedidos pendientes:', idsPendientes);
      setPedidosSeleccionados(idsPendientes);
      setSeleccionarTodos(true);
    }
  };

  // Actualizar el estado de "seleccionar todos" cuando cambian las selecciones individuales
  useEffect(() => {
    const pedidosPendientes = pedidos.filter(p => p.estado === 'pendiente' || p.estado === 'en_proceso');
    const todosPendientesSeleccionados = pedidosPendientes.length > 0 && 
      pedidosPendientes.every(p => pedidosSeleccionados.includes(p.id));
    setSeleccionarTodos(todosPendientesSeleccionados);
  }, [pedidosSeleccionados, pedidos]);

  const handleMarcarSeleccionadosCompletados = async () => {
    console.log('🚀 FUNCIÓN INICIADA: handleMarcarSeleccionadosCompletados');
    console.log('🔍 Estado actual de pedidosSeleccionados:', pedidosSeleccionados);
    console.log('🔍 Longitud de pedidosSeleccionados:', pedidosSeleccionados.length);
    try {
      if (pedidosSeleccionados.length === 0) {
        setSnackbar({
          open: true,
          message: 'No hay pedidos seleccionados para marcar como completados',
          severity: 'warning',
        });
        return;
      }

      console.log('🔍 Pedidos seleccionados:', pedidosSeleccionados.length);
      console.log('❓ Mostrando confirmación al usuario para', pedidosSeleccionados.length, 'pedidos');
      
      if (window.confirm(`¿Está seguro de marcar ${pedidosSeleccionados.length} pedido(s) seleccionado(s) como completados?`)) {
        console.log('✅ Usuario confirmó la acción');
        console.log('⏳ Procesando pedidos secuencialmente...');
        // Procesar pedidos uno por uno para evitar conflictos de transacciones
        for (let i = 0; i < pedidosSeleccionados.length; i++) {
          const pedidoId = pedidosSeleccionados[i];
          console.log(`📋 Procesando ${i + 1} de ${pedidosSeleccionados.length} pedidos - ID: ${pedidoId}`);
          
          try {
            // Obtener datos completos del pedido
            console.log(`📥 Obteniendo datos del pedido ${pedidoId}...`);
            const response = await authenticatedFetch(`http://localhost:5000/api/pedidos/${pedidoId}`);
            if (!response.ok) throw new Error('Error al obtener pedido');
            const pedidoCompleto = { data: await response.json() };
            console.log(`📥 Datos obtenidos para pedido ${pedidoId}:`, pedidoCompleto.data);
            
            // Preparar datos para actualizar con estructura correcta
            const datosActualizacion = {
              cliente_id: pedidoCompleto.data.cliente_id,
              fecha: pedidoCompleto.data.fecha,
              periodo: pedidoCompleto.data.periodo,
              estado: 'completado',
              total: pedidoCompleto.data.total,
              notas: pedidoCompleto.data.notas || '',
              detalles: pedidoCompleto.data.detalles || []
            };
            console.log(`📤 Enviando actualización para pedido ${pedidoId}:`, datosActualizacion);
            
            // Actualizar el pedido
            const updateResponse = await authenticatedFetch(`http://localhost:5000/api/pedidos/${pedidoId}`, {
              method: 'PUT',
              body: JSON.stringify(datosActualizacion)
            });
            if (!updateResponse.ok) throw new Error('Error al actualizar pedido');
            const resultado = { data: await updateResponse.json() };
            console.log(`✅ Pedido ${pedidoId} actualizado exitosamente:`, resultado.data);
          } catch (error) {
            console.error(`💥 Error actualizando pedido ${pedidoId}:`, error);
            console.error(`💥 Error response:`, error.response);
            console.error(`💥 Error message:`, error.message);
            console.error(`💥 Error stack:`, error.stack);
            throw error;
          }
        }
        console.log('✅ Todos los pedidos procesados, recargando pedidos...');
        
        // Limpiar selección
        setPedidosSeleccionados([]);
        setSeleccionarTodos(false);
        
        fetchPedidos(); // Recargar pedidos después de actualizar

        setSnackbar({
          open: true,
          message: `${pedidosSeleccionados.length} pedido(s) seleccionado(s) marcado(s) como completados`,
          severity: 'success',
        });
        console.log('🎉 Proceso completado exitosamente');
      } else {
        console.log('❌ Usuario canceló la acción');
      }
    } catch (error) {
      console.error('💥 ERROR GENERAL en handleMarcarSeleccionadosCompletados:', error);
      console.error('💥 Stack trace:', error.stack);
      setSnackbar({
        open: true,
        message: 'Error al marcar los pedidos como completados: ' + (error.response?.data?.error || error.message),
        severity: 'error',
      });
    }
  };

  const handleRepeatOrder = async (pedido) => {
    try {
      // Crear un nuevo pedido basado en el pedido existente
      const nuevoPedido = {
        cliente_id: pedido.cliente_id,
        fecha: new Date().toISOString(),
        periodo: pedido.periodo,
        estado: 'pendiente',
        notas: `Repetición del pedido #${pedido.id}`,
        detalles: pedido.detalles || [],
        total: pedido.total,
      };


      const response = await axios.post('http://localhost:5000/api/pedidos', nuevoPedido);
      const nuevoPedidoId = response.data.id;

      setSnackbar({
        open: true,
        message: `Pedido repetido correctamente. Nuevo pedido #${nuevoPedidoId}`,
        severity: 'success',
      });

      // Recargar la lista de pedidos
      fetchPedidos();

      // Opcional: navegar al nuevo pedido después de un breve retraso
      setTimeout(() => {
        navigate(`/pedidos/${nuevoPedidoId}`);
      }, 2000);
    } catch (error) {
       console.error('Error al repetir pedido:', error);
       setSnackbar({
         open: true,
         message: 'Error al repetir el pedido',
         severity: 'error',
       });
     }
   };

  const handleCloseSnackbar = () => {
    setSnackbar({ ...snackbar, open: false });
  };

  const handleFiltroFechaChange = (newDate) => {
    setFiltroFecha(newDate);
  };

  const handleFiltroPeriodoChange = (event, newValue) => {
    setTabValue(newValue);
    const periodos = ['mañana', 'tarde', 'todos'];
    setFiltroPeriodo(periodos[newValue]);
  };

  const getEstadoChip = (estado) => {
    switch (estado) {
      case 'pendiente':
        return <Chip label="Pendiente" color="warning" size="small" />;
      case 'en_proceso':
        return <Chip label="En proceso" color="info" size="small" />;
      case 'completado':
        return <Chip label="Completado" color="success" size="small" />;
      case 'cancelado':
        return <Chip label="Cancelado" color="error" size="small" />;
      default:
        return <Chip label={estado} size="small" />;
    }
  };

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4">Pedidos</Typography>
        <Box display="flex" gap={2}>

          <Button
            variant="outlined"
            color="success"
            startIcon={<CheckCircleIcon />}
            onClick={handleMarcarSeleccionadosCompletados}
            disabled={pedidosSeleccionados.length === 0}
          >
            Marcar Seleccionados Completados {pedidosSeleccionados.length > 0 && `(${pedidosSeleccionados.length})`}
          </Button>
          <Button
            variant="outlined"
            color="error"
            startIcon={<DeleteIcon />}
            onClick={() => setPedidosSeleccionados([])}
            disabled={pedidosSeleccionados.length === 0}
          >
            Vaciar Selección
          </Button>
          <Button
            variant="outlined"
            color="warning"
            startIcon={<LocalShippingIcon />}
            onClick={() => handlePrintPlanillaDiaria('repartidor')}
            disabled={pedidos.length === 0}
          >
            Planilla de Reparto
          </Button>
          <Button
            variant="outlined"
            color="secondary"
            startIcon={<RestaurantIcon />}
            onClick={() => handlePrintPlanillaDiaria('preparador')}
            disabled={pedidos.length === 0}
          >
            Planilla de Producción
          </Button>
          <Button
            variant="contained"
            color="primary"
            startIcon={<AddIcon />}
            onClick={() => handleOpenDialog()}
          >
            Nuevo Pedido
          </Button>
        </Box>
      </Box>

      <Paper sx={{ mb: 3, p: 2 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} sm={4}>
            <DatePicker
              label="Fecha"
              value={filtroFecha}
              onChange={handleFiltroFechaChange}
              format="dd/MM/yyyy"
              slotProps={{ textField: { fullWidth: true, variant: 'outlined' } }}
            />
          </Grid>
          <Grid item xs={12} sm={8}>
            <Tabs
              value={tabValue}
              onChange={handleFiltroPeriodoChange}
              indicatorColor="primary"
              textColor="primary"
              variant="fullWidth"
            >
              <Tab label="Mañana" />
              <Tab label="Tarde" />
              <Tab label="Todos" />
            </Tabs>
          </Grid>
        </Grid>
      </Paper>

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell padding="checkbox">
                <Checkbox
                  checked={seleccionarTodos}
                  onChange={handleSeleccionarTodos}
                  indeterminate={pedidosSeleccionados.length > 0 && pedidosSeleccionados.length < pedidos.length}
                />
              </TableCell>
              <TableCell>Cliente</TableCell>
              <TableCell>Fecha</TableCell>
              <TableCell>Periodo</TableCell>
              <TableCell>Estado</TableCell>
              <TableCell align="right">Total</TableCell>
              <TableCell>Notas</TableCell>
              <TableCell align="center">Acciones</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {pedidos.map((pedido) => (
              <TableRow key={pedido.id}>
                <TableCell padding="checkbox">
                  <Checkbox
                    checked={pedidosSeleccionados.includes(pedido.id)}
                    onChange={() => handleSeleccionarPedido(pedido.id)}
                  />
                </TableCell>
                <TableCell>{pedido.cliente_nombre}</TableCell>
                <TableCell>
                  {format(new Date(pedido.fecha), 'dd/MM/yyyy', { locale: es })}
                </TableCell>
                <TableCell>
                  {pedido.periodo === 'mañana' ? 'Mañana' : 'Tarde'}
                </TableCell>
                <TableCell>{getEstadoChip(pedido.estado)}</TableCell>
                <TableCell align="right">${pedido.total.toFixed(2)}</TableCell>
                <TableCell>{pedido.notas}</TableCell>
                <TableCell align="center">
                  <IconButton
                    color="info"
                    size="small"
                    onClick={() => navigate(`/pedidos/${pedido.id}`)}
                    title="Ver detalles"
                  >
                    <VisibilityIcon />
                  </IconButton>
                  <IconButton
                    color="primary"
                    size="small"
                    onClick={() => navigate(`/pedidos/${pedido.id}/edit`)}
                    title="Editar pedido"
                  >
                    <EditIcon />
                  </IconButton>
                  <IconButton
                    color="success"
                    size="small"
                    onClick={() => handleRepeatOrder(pedido)}
                    title="Repetir pedido"
                  >
                    <RepeatIcon />
                  </IconButton>
                  <IconButton
                    color="warning"
                    size="small"
                    onClick={() => handlePrint(pedido, 'repartidor')}
                    title="Imprimir hoja de reparto"
                  >
                    <LocalShippingIcon />
                  </IconButton>
                  <IconButton
                    color="secondary"
                    size="small"
                    onClick={() => handlePrint(pedido, 'preparador')}
                    title="Imprimir hoja de producción"
                  >
                    <RestaurantIcon />
                  </IconButton>
                  <IconButton
                    color="error"
                    size="small"
                    onClick={() => handleDelete(pedido.id)}
                    title="Eliminar pedido"
                  >
                    <DeleteIcon />
                  </IconButton>
                </TableCell>
              </TableRow>
            ))}
            {pedidos.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} align="center">
                  No hay pedidos para la fecha y periodo seleccionados
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="md" fullWidth>
        <DialogTitle>{isEditing ? 'Editar Pedido' : 'Nuevo Pedido'}</DialogTitle>
        <DialogContent>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth margin="dense">
                <InputLabel id="cliente-label">Cliente</InputLabel>
                <Select
                  labelId="cliente-label"
                  name="cliente_id"
                  value={currentPedido.cliente_id}
                  onChange={handleInputChange}
                  label="Cliente"
                  required
                >
                  <MenuItem value="">
                    <em>Seleccione un cliente</em>
                  </MenuItem>
                  {clientes.map((cliente) => (
                    <MenuItem key={cliente.id} value={cliente.id}>
                      {cliente.nombre}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <DatePicker
                label="Fecha"
                value={currentPedido.fecha}
                onChange={handleDateChange}
                format="dd/MM/yyyy"
                slotProps={{ textField: { fullWidth: true, margin: 'dense' } }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth margin="dense">
                <InputLabel id="periodo-label">Periodo</InputLabel>
                <Select
                  labelId="periodo-label"
                  name="periodo"
                  value={currentPedido.periodo}
                  onChange={handleInputChange}
                  label="Periodo"
                >
                  <MenuItem value="mañana">Mañana</MenuItem>
                  <MenuItem value="tarde">Tarde</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth margin="dense">
                <InputLabel id="estado-label">Estado</InputLabel>
                <Select
                  labelId="estado-label"
                  name="estado"
                  value={currentPedido.estado}
                  onChange={handleInputChange}
                  label="Estado"
                >
                  <MenuItem value="pendiente">Pendiente</MenuItem>
                  <MenuItem value="en_proceso">En proceso</MenuItem>
                  <MenuItem value="completado">Completado</MenuItem>
                  <MenuItem value="cancelado">Cancelado</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <TextField
                margin="dense"
                name="notas"
                label="Notas"
                type="text"
                fullWidth
                multiline
                rows={2}
                variant="outlined"
                value={currentPedido.notas}
                onChange={handleInputChange}
              />
            </Grid>
          </Grid>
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

export default Pedidos;