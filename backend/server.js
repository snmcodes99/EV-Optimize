const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();

const graphRoutes = require('./routes/graphs');
const optimizeRoutes = require('./routes/optimize');
const osmRoutes = require('./routes/osm');

const app = express();

app.use(cors());
app.use(express.json());

// Connect to MongoDB
const mongoURL = process.env.MONGO_URL || 'mongodb://localhost:27017/ev_optimizer';
mongoose.connect(mongoURL)
  .then(() => console.log('MongoDB connected'))
  .catch(err => console.error('MongoDB error:', err));

// Routes
app.use('/api/graphs', graphRoutes);
app.use('/api/optimize', optimizeRoutes);
app.use('/api/osm', osmRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date() });
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Backend running on port ${PORT}`);
});
