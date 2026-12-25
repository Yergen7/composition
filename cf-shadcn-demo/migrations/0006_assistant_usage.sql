-- Сколько вопросов помощнику задали за сутки (не больше 100 на весь сайт).
CREATE TABLE assistant_usage (day TEXT PRIMARY KEY, questions INTEGER NOT NULL);
