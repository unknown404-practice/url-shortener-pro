process.env.NODE_ENV = "test";
process.env.MONGO_URI = process.env.MONGO_URI || "mongodb://localhost:27017/url_shortener_test";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test_secret_key_16_chars_min";
