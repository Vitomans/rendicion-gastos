// Los tests usan su propia base de datos, para no mezclarse con la de desarrollo
process.env.MONGODB_URI = 'mongodb://localhost:27017/gastos_test';
