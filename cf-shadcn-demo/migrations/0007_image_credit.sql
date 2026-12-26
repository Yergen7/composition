-- Откуда картинка, если её нашли в интернете: автор, лицензия и ссылка на источник (JSON). Пусто — своя или нарисованная.
ALTER TABLE products ADD COLUMN image_credit TEXT NOT NULL DEFAULT '';
