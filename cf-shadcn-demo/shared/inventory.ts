// Types shared by the Worker API and the React app.

export type Product = {
  id: string
  sku: string
  name: string
  category: string
  /** Units currently in the warehouse */
  stock: number
  /** Reorder threshold: below it the product counts as low stock */
  minStock: number
  /** Price per unit, KZT */
  price: number
  location: string
}

export type InventoryResponse = {
  products: Product[]
}

/** What the "new product" form sends to POST /api/products */
export type NewProduct = Pick<Product, 'name' | 'category' | 'stock' | 'minStock' | 'price'>
