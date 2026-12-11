import type { Product } from '../shared/inventory.ts'

// Demo data. Replace with D1 (or another store) for a real warehouse.
export const products: Product[] = [
  { id: '1', sku: 'EL-001', name: 'Наушники беспроводные', category: 'Электроника', stock: 42, minStock: 10, price: 18900, location: 'A-01' },
  { id: '2', sku: 'EL-002', name: 'Powerbank 10000 мА·ч', category: 'Электроника', stock: 7, minStock: 15, price: 9500, location: 'A-02' },
  { id: '3', sku: 'EL-003', name: 'Кабель USB-C 1 м', category: 'Электроника', stock: 130, minStock: 40, price: 1900, location: 'A-03' },
  { id: '4', sku: 'HM-001', name: 'Чайник электрический', category: 'Дом и кухня', stock: 14, minStock: 8, price: 14500, location: 'B-01' },
  { id: '5', sku: 'HM-002', name: 'Сковорода 28 см', category: 'Дом и кухня', stock: 0, minStock: 6, price: 8200, location: 'B-02' },
  { id: '6', sku: 'HM-003', name: 'Набор контейнеров', category: 'Дом и кухня', stock: 53, minStock: 20, price: 4300, location: 'B-03' },
  { id: '7', sku: 'GR-001', name: 'Кофе в зёрнах 1 кг', category: 'Продукты', stock: 23, minStock: 25, price: 11200, location: 'C-01' },
  { id: '8', sku: 'GR-002', name: 'Чай чёрный 100 пак.', category: 'Продукты', stock: 88, minStock: 30, price: 2100, location: 'C-02' },
  { id: '9', sku: 'GR-003', name: 'Шоколад тёмный', category: 'Продукты', stock: 160, minStock: 50, price: 850, location: 'C-03' },
  { id: '10', sku: 'CL-001', name: 'Футболка базовая', category: 'Одежда', stock: 64, minStock: 20, price: 5400, location: 'D-01' },
  { id: '11', sku: 'CL-002', name: 'Носки, 5 пар', category: 'Одежда', stock: 4, minStock: 25, price: 2800, location: 'D-02' },
  { id: '12', sku: 'CL-003', name: 'Куртка демисезонная', category: 'Одежда', stock: 11, minStock: 5, price: 32000, location: 'D-03' },
]
