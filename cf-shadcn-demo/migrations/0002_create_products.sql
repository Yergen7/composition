-- Товары, добавленные через форму «Новый товар».
-- Их остаток лежит там же, где у остальных: в таблице stock.
CREATE TABLE products (
  id TEXT PRIMARY KEY,
  sku TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  min_stock INTEGER NOT NULL CHECK (min_stock >= 0),
  price INTEGER NOT NULL CHECK (price >= 0),
  location TEXT NOT NULL
);
