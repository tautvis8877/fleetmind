const express = require('express');
const cors = require('cors');
const departmentsRoutes = require('./src/routes/departments');
const usersRoutes = require('./src/routes/users');
const driverRoutes = require('./src/routes/drivers');
const driverProfileRoutes = require('./src/routes/driverProfiles');
const vehiclesRoutes = require('./src/routes/vehicles');
const routePointsRoutes = require('./src/routes/routePoints');
const routesRouter = require('./src/routes/routes');
const dailyAssignmentsRouter = require('./src/routes/dailyAssignments');
const publicKioskRouter = require('./src/routes/publicKiosk');

const app = express();

// CORS – leidžiam frontui
app.use(cors({
  origin: ['https://fleet-mind.com', 'https://www.fleet-mind.com'],
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// Body parser
app.use(express.json());

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});


// Auth routes
const authRoutes = require('./src/routes/auth');
app.use('/auth', authRoutes);
app.use('/drivers', driverRoutes);
app.use('/driver-profiles', driverProfileRoutes);
app.use('/vehicles', vehiclesRoutes);
app.use('/route-points', routePointsRoutes);
app.use('/routes', routesRouter);
app.use('/daily-assignments', dailyAssignmentsRouter);
app.use('/public-kiosk', publicKioskRouter);

const companiesRoutes = require('./src/routes/companies');
app.use('/companies', companiesRoutes);
app.use('/departments', departmentsRoutes);
app.use('/users', usersRoutes);
// Port
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`FleetMind API is running on port ${PORT}`);
});

module.exports = app;
