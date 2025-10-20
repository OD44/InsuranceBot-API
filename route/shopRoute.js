const express = require('express');
const { authenticateUser } = require('../middleware/auth');
const { getProducts, addToCart, getCart, updateCart, removeFromCart } = require('../controller/shops');
const shopRouter = express.Router();

// Fetch all products
shopRouter.get('/products', getProducts);

shopRouter.use(authenticateUser);

// Get cart items
shopRouter.post('/cart/add', addToCart);
shopRouter.get('/cart', getCart);
shopRouter.patch('/cart/update/:itemId', updateCart);
shopRouter.delete('/cart/remove/:itemId', removeFromCart);

module.exports = shopRouter;