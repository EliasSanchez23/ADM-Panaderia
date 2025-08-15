import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  AppBar,
  Toolbar,
  Typography,
  Button,
  Box,
  Menu,
  MenuItem,
  Avatar,
  Chip,
  Divider,
  ListItemIcon,
  ListItemText,
  Tabs,
  Tab
} from '@mui/material';
import {
  Person,
  ExitToApp,
  AdminPanelSettings,
  Work,
  AccountBalance,
  People,
  ShoppingCart,
  Inventory,
  Receipt,
  Home
} from '@mui/icons-material';
import { useAuth } from '../contexts/AuthContext';

const Navbar = () => {
  const { user, logout, isAdmin, isContador } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [anchorEl, setAnchorEl] = useState(null);
  const open = Boolean(anchorEl);

  // Obtener el tab actual basado en la ruta
  const getCurrentTab = () => {
    const path = location.pathname;
    if (path === '/' || path === '') return 0;
    if (path.startsWith('/clientes')) return 1;
    if (path.startsWith('/pedidos')) return 2;
    if (path.startsWith('/productos')) return 3;
    if (path.startsWith('/facturas')) return 4;
    return 0;
  };

  const handleTabChange = (event, newValue) => {
    switch (newValue) {
      case 0:
        navigate('/');
        break;
      case 1:
        navigate('/clientes');
        break;
      case 2:
        navigate('/pedidos');
        break;
      case 3:
        navigate('/productos');
        break;
      case 4:
        navigate('/facturas');
        break;
      default:
        navigate('/');
    }
  };

  // Obtener las tabs disponibles según el rol
  const getAvailableTabs = () => {
    const tabs = [
      { label: 'Inicio', icon: <Home />, value: 0 }
    ];

    // Clientes, Pedidos y Productos para admin y empleado
    if (isAdmin || user?.role === 'empleado') {
      tabs.push(
        { label: 'Clientes', icon: <People />, value: 1 },
        { label: 'Pedidos', icon: <ShoppingCart />, value: 2 },
        { label: 'Productos', icon: <Inventory />, value: 3 }
      );
    }

    // Facturas para admin y contador
    if (isAdmin || isContador) {
      tabs.push({ label: 'Facturas', icon: <Receipt />, value: 4 });
    }

    return tabs;
  };

  const handleClick = (event) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  const handleLogout = () => {
    handleClose();
    logout();
  };

  const getRoleIcon = (role) => {
    switch (role) {
      case 'admin':
        return <AdminPanelSettings />;
      case 'contador':
        return <AccountBalance />;
      case 'empleado':
        return <Work />;
      default:
        return <Person />;
    }
  };

  const getRoleLabel = (role) => {
    switch (role) {
      case 'admin':
        return 'Administrador';
      case 'contador':
        return 'Contador';
      case 'empleado':
        return 'Empleado';
      default:
        return role;
    }
  };

  const getRoleColor = (role) => {
    switch (role) {
      case 'admin':
        return 'error';
      case 'contador':
        return 'primary';
      case 'empleado':
        return 'success';
      default:
        return 'default';
    }
  };

  return (
    <AppBar position="static" sx={{ mb: 2 }}>
      <Toolbar>
        <Typography variant="h6" component="div" sx={{ mr: 4 }}>
          🥖 ADM Panadería
        </Typography>
        
        {user && (
          <>
            <Box sx={{ flexGrow: 1 }}>
              <Tabs
                value={getCurrentTab()}
                onChange={handleTabChange}
                textColor="inherit"
                indicatorColor="secondary"
                sx={{
                  '& .MuiTab-root': {
                    color: 'rgba(255, 255, 255, 0.7)',
                    '&.Mui-selected': {
                      color: 'white',
                    },
                  },
                }}
              >
                {getAvailableTabs().map((tab) => (
                  <Tab
                    key={tab.value}
                    icon={tab.icon}
                    label={tab.label}
                    value={tab.value}
                    sx={{ minHeight: 64 }}
                  />
                ))}
              </Tabs>
            </Box>
            
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Chip
              icon={getRoleIcon(user.role)}
              label={getRoleLabel(user.role)}
              color={getRoleColor(user.role)}
              variant="outlined"
              sx={{ 
                color: 'white',
                borderColor: 'rgba(255, 255, 255, 0.5)',
                '& .MuiChip-icon': {
                  color: 'white'
                }
              }}
            />
            
            <Button
              color="inherit"
              onClick={handleClick}
              startIcon={
                <Avatar sx={{ width: 32, height: 32, bgcolor: 'rgba(255, 255, 255, 0.2)' }}>
                  {user.nombre_completo ? user.nombre_completo.charAt(0).toUpperCase() : user.username.charAt(0).toUpperCase()}
                </Avatar>
              }
              sx={{ textTransform: 'none' }}
            >
              {user.nombre_completo || user.username}
            </Button>
            
            <Menu
              anchorEl={anchorEl}
              open={open}
              onClose={handleClose}
              onClick={handleClose}
              PaperProps={{
                elevation: 0,
                sx: {
                  overflow: 'visible',
                  filter: 'drop-shadow(0px 2px 8px rgba(0,0,0,0.32))',
                  mt: 1.5,
                  minWidth: 200,
                  '& .MuiAvatar-root': {
                    width: 32,
                    height: 32,
                    ml: -0.5,
                    mr: 1,
                  },
                  '&:before': {
                    content: '""',
                    display: 'block',
                    position: 'absolute',
                    top: 0,
                    right: 14,
                    width: 10,
                    height: 10,
                    bgcolor: 'background.paper',
                    transform: 'translateY(-50%) rotate(45deg)',
                    zIndex: 0,
                  },
                },
              }}
              transformOrigin={{ horizontal: 'right', vertical: 'top' }}
              anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
            >
              <MenuItem disabled>
                <ListItemIcon>
                  <Person fontSize="small" />
                </ListItemIcon>
                <Box>
                  <Typography variant="subtitle2">
                    {user.nombre_completo || user.username}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {user.email}
                  </Typography>
                </Box>
              </MenuItem>
              
              <Divider />
              
              <MenuItem onClick={handleLogout}>
                <ListItemIcon>
                  <ExitToApp fontSize="small" />
                </ListItemIcon>
                <ListItemText>Cerrar Sesión</ListItemText>
              </MenuItem>
            </Menu>
            </Box>
          </>
        )}
      </Toolbar>
    </AppBar>
  );
};

export default Navbar;