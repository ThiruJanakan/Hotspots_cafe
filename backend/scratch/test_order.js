const OrderRepository = require('../src/repositories/OrderRepository');

async function testCreateOrder() {
    try {
        console.log('Testing createOrder...');
        const result = await OrderRepository.create({
            items: [{ id: 1, quantity: 1, price: 100 }],
            total_price: 95,
            discount_amount: 5
        });
        console.log('Order created successfully:', result);
        process.exit(0);
    } catch (error) {
        console.error('Test failed with error:', error);
        process.exit(1);
    }
}

testCreateOrder();
