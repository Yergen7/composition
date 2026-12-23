-- Цвет товара из формы «Новый товар». Пустая строка — не указан.
ALTER TABLE products ADD COLUMN color TEXT NOT NULL DEFAULT '';
