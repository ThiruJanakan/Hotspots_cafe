const ProductRepository = require('../repositories/ProductRepository');

class ProductService {
  async getAllProducts() {
    return await ProductRepository.getAll();
  }

  async getProductById(id) {
    const product = await ProductRepository.getById(id);
    if (!product) {
      throw new Error('Product not found');
    }
    return product;
  }

  async createProduct(productData) {
    // Business logic: validations, etc.
    if (!productData.name || !productData.price) {
      throw new Error('Name and price are required');
    }
    return await ProductRepository.create(productData);
  }

  async updateProduct(id, productData) {
    const existingProduct = await ProductRepository.getById(id);
    if (!existingProduct) {
      throw new Error('Product not found');
    }
    return await ProductRepository.update(id, productData);
  }

  async deleteProduct(id) {
    const existingProduct = await ProductRepository.getById(id);
    if (!existingProduct) {
      throw new Error('Product not found');
    }
    return await ProductRepository.delete(id);
  }
}

module.exports = new ProductService();
