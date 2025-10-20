module.exports = (req, res, next) => {
    const token = req.headers['x-asset-token'];
    const expectedToken = process.env.ASSET_ACCESS_TOKEN;

    if (!token || token !== expectedToken) {
        return res.status(401).json({ error: 'Unauthorized: Invalid asset token' });
    }

    next();
};
