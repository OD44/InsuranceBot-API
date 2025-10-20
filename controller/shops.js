const { Shop, Item } = require('../model/shop');

// Fetch all products
const getProducts = async (req, res) => {
  try {
    const products = await Item.find({});
    res.status(200).json(products);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Add item to cart
const addToCart = async (req, res) => {
  try {
      const { itemId, quantity } = req.body;
      const userId = req.user?.userId;

      if (!userId) {
          return res.status(401).json({ error: "User not authenticated", success: false });
      }

      if (!itemId || !quantity || quantity <= 0) {
          return res.status(400).json({ error: "Invalid itemId or quantity", success: false });
      }

      // Ensure item exists
      const item = await Item.findById(itemId);
      if (!item) {
          return res.status(404).json({ message: 'Item not found' });
      }

      // Fetch the user's shop/cart
      let shop = await Shop.findOne({ userId });

      if (!shop) {
          shop = new Shop({ userId, cart: [] });
      }

      // Check if the item is already in the cart
      const cartItem = shop.cart.find(cartItem => cartItem.itemId.toString() === itemId);

      if (cartItem) {
          cartItem.quantity += quantity;
      } else {
          shop.cart.push({ itemId, quantity, price: item.price });
      }

      await shop.save();

      res.status(200).json({
          message: "Item added to cart successfully",
          cart: shop.cart
      });
  } catch (error) {
      console.error("Error adding to cart:", error);
      res.status(500).json({ message: "Server error", error: error.message || error });
  }
};

// Get cart items
const getCart = async (req, res) => {
    const userId = req.user?.userId;

    if (!userId) {
        return res.status(401).json({ error: "User not authenticated", success: false });
    }

  try {
    const shop = await Shop.findOne({ userId }).populate('cart.itemId');
    if (!shop) {
      return res.status(404).json({ message: 'Cart not found' });
    }

    res.status(200).json(shop.cart);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Update cart item quantity
const updateCart = async (req, res) => {
  const { quantity } = req.body;
  const { itemId } = req.params;
  const userId = req.user?.userId;

  if (!userId) {
    return res.status(401).json({ error: "User not authenticated", success: false });
  }

  try {
    // Find the user's shop (cart)
    const shop = await Shop.findOne({ userId });

    if (!shop) {
      return res.status(404).json({ message: "Cart not found" });
    }

    // Find the cart item by itemId
    const cartItemIndex = shop.cart.findIndex(
      (cartItem) => cartItem.itemId.toString() === itemId
    );

    if (cartItemIndex === -1) {
      return res.status(404).json({ message: "Item not found in cart" });
    }

    // If quantity is zero or negative, remove the item from the cart
    if (quantity <= 0) {
      shop.cart.splice(cartItemIndex, 1);
    } else {
      shop.cart[cartItemIndex].quantity = quantity;
    }

    await shop.save();
    res.status(200).json({ message: "Cart updated successfully", cart: shop.cart });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Remove item from cart
const removeFromCart = async (req, res) => {
  const { itemId } = req.params;
  const userId = req.user?.userId;

  if (!userId) {
    return res.status(401).json({ error: "User not authenticated", success: false });
  }

  try {
    const shop = await Shop.findOne({ userId });

    if (!shop) {
      return res.status(404).json({ message: 'Cart not found' });
    }

    // Check if item exists in cart
    const cartItemIndex = shop.cart.findIndex(cartItem => cartItem.itemId.toString() === itemId);

    if (cartItemIndex === -1) {
      return res.status(404).json({ message: 'Item not found in cart' });
    }

    // Remove the item from cart
    shop.cart.splice(cartItemIndex, 1);

    // Save only if an item was removed
    await shop.save();

    res.status(200).json({ message: 'Item removed successfully', cart: shop.cart });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

module.exports = { getProducts, addToCart, getCart, updateCart, removeFromCart };