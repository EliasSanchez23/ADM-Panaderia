const axios = require('axios');

// Función para probar eliminación completa
async function testFullDelete() {
  const baseURL = 'http://localhost:5000/api';
  
  console.log('Probando eliminación completa...');
  
  try {
    // 1. Crear un producto de prueba
    console.log('\n1. Creando producto de prueba...');
    const nuevoProducto = {
      nombre: 'Producto de Prueba DELETE',
      precio: 10.50,
      descripcion: 'Producto para probar eliminación'
    };
    
    const createResponse = await axios.post(`${baseURL}/productos`, nuevoProducto);
    console.log('Producto creado:', createResponse.data);
    const productoId = createResponse.data.id;
    
    // 2. Verificar que el producto existe
    console.log('\n2. Verificando que el producto existe...');
    const getResponse = await axios.get(`${baseURL}/productos/${productoId}`);
    console.log('Producto encontrado:', getResponse.data);
    
    // 3. Eliminar el producto
    console.log('\n3. Eliminando el producto...');
    const deleteResponse = await axios.delete(`${baseURL}/productos/${productoId}`);
    console.log('Respuesta de eliminación:', deleteResponse.data);
    
    // 4. Verificar que el producto ya no existe
    console.log('\n4. Verificando que el producto ya no existe...');
    try {
      await axios.get(`${baseURL}/productos/${productoId}`);
      console.log('ERROR: El producto aún existe después de eliminarlo');
    } catch (error) {
      if (error.response?.status === 404) {
        console.log('✅ CORRECTO: El producto fue eliminado exitosamente');
      } else {
        console.log('Error inesperado:', error.response?.data);
      }
    }
    
    console.log('\n✅ Prueba de eliminación completada exitosamente');
    
  } catch (error) {
    console.error('❌ Error en la prueba:', error.response?.data || error.message);
  }
}

// Ejecutar la prueba
testFullDelete();