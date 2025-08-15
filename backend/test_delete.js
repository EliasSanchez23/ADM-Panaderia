const axios = require('axios');

// Función para probar las APIs de eliminación
async function testDeleteAPIs() {
  const baseURL = 'http://localhost:5000/api';
  
  console.log('Probando APIs de eliminación...');
  
  try {
    // Probar eliminación de producto inexistente
    console.log('\n1. Probando eliminación de producto inexistente (ID: 9999)');
    try {
      const response = await axios.delete(`${baseURL}/productos/9999`);
      console.log('Respuesta:', response.data);
    } catch (error) {
      console.log('Error esperado:', error.response?.status, error.response?.data);
    }
    
    // Probar eliminación de cliente inexistente
    console.log('\n2. Probando eliminación de cliente inexistente (ID: 9999)');
    try {
      const response = await axios.delete(`${baseURL}/clientes/9999`);
      console.log('Respuesta:', response.data);
    } catch (error) {
      console.log('Error esperado:', error.response?.status, error.response?.data);
    }
    
    // Probar eliminación de pedido inexistente
    console.log('\n3. Probando eliminación de pedido inexistente (ID: 9999)');
    try {
      const response = await axios.delete(`${baseURL}/pedidos/9999`);
      console.log('Respuesta:', response.data);
    } catch (error) {
      console.log('Error esperado:', error.response?.status, error.response?.data);
    }
    
    // Obtener datos existentes para probar eliminación real
    console.log('\n4. Obteniendo datos existentes...');
    
    const productos = await axios.get(`${baseURL}/productos`);
    console.log('Productos disponibles:', productos.data.length);
    
    const clientes = await axios.get(`${baseURL}/clientes`);
    console.log('Clientes disponibles:', clientes.data.length);
    
    const pedidos = await axios.get(`${baseURL}/pedidos`);
    console.log('Pedidos disponibles:', pedidos.data.length);
    
  } catch (error) {
    console.error('Error en las pruebas:', error.message);
  }
}

// Ejecutar las pruebas
testDeleteAPIs();