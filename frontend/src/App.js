import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { CssBaseline, Container, Box } from '@mui/material';
import { LocalizationProvider } from '@mui/x-date-pickers';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { es } from 'date-fns/locale';
import { AuthProvider } from './contexts/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Navbar from './components/Navbar';

// Componentes
import Dashboard from './pages/Dashboard';
import Clientes from './pages/Clientes';
import DetalleCliente from './pages/DetalleCliente';
import Pedidos from './pages/Pedidos';
import DetallePedido from './pages/DetallePedido';
import EditarPedido from './pages/EditarPedido';
import NuevoPedido from './pages/NuevoPedido';
import Productos from './pages/Productos';
import Facturas from './pages/Facturas';

// Tema personalizado
const theme = createTheme({
  palette: {
    primary: {
      main: '#8D6E63', // Marrón claro (color pan)
    },
    secondary: {
      main: '#FFA726', // Naranja (color masa)
    },
    background: {
      default: '#f5f5f5',
    },
  },
  typography: {
    fontFamily: '"Roboto", "Helvetica", "Arial", sans-serif',
    h5: {
      fontWeight: 600,
    },
    h6: {
      fontWeight: 500,
    },
  },
});

function App() {
  return (
    <ThemeProvider theme={theme}>
      <LocalizationProvider dateAdapter={AdapterDateFns} adapterLocale={es}>
        <CssBaseline />
        <AuthProvider>
          <Router>
            <ProtectedRoute>
              <Box sx={{ minHeight: '100vh', bgcolor: 'grey.50' }}>
                <Navbar />
                <Container maxWidth="lg" sx={{ py: 2 }}>
                  <Routes>
                    <Route 
                      path="/" 
                      element={
                        <ProtectedRoute>
                          <Dashboard />
                        </ProtectedRoute>
                      } 
                    />
                    <Route 
                      path="/clientes" 
                      element={
                        <ProtectedRoute requiredRoles={['admin', 'empleado']}>
                          <Clientes />
                        </ProtectedRoute>
                      } 
                    />
                    <Route path="/clientes/:id" element={<DetalleCliente />} />
                    <Route 
                      path="/pedidos" 
                      element={
                        <ProtectedRoute requiredRoles={['admin', 'empleado']}>
                          <Pedidos />
                        </ProtectedRoute>
                      } 
                    />
                    <Route path="/pedidos/nuevo" element={<NuevoPedido />} />
                    <Route path="/pedidos/:id" element={<DetallePedido />} />
                    <Route path="/pedidos/:id/edit" element={<EditarPedido />} />
                    <Route 
                      path="/productos" 
                      element={
                        <ProtectedRoute requiredRoles={['admin', 'empleado']}>
                          <Productos />
                        </ProtectedRoute>
                      } 
                    />
                    <Route 
                      path="/facturas" 
                      element={
                        <ProtectedRoute requiredRoles={['admin', 'contador']}>
                          <Facturas />
                        </ProtectedRoute>
                      } 
                    />
                  </Routes>
                </Container>
              </Box>
            </ProtectedRoute>
          </Router>
        </AuthProvider>
      </LocalizationProvider>
    </ThemeProvider>
  );
}

export default App;