// Versioned, additive schema. No automatic synchronization or DROP statements.
const id = 'CHAR(24) CHARACTER SET ascii COLLATE ascii_bin';
const money = 'DECIMAL(34,2)';
const timestamps =
  'createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), updatedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)';
const table = (name: string, fields: string) =>
  `CREATE TABLE IF NOT EXISTS ${name} (${fields}) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;
export const schemaVersion = '005_managed_menu_groups';
export const schemaStatements = [
  table(
    'schema_migrations',
    'version VARCHAR(100) PRIMARY KEY, appliedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)',
  ),
  table('app_locks', 'name VARCHAR(64) PRIMARY KEY'),
  "INSERT IGNORE INTO app_locks (name) VALUES ('admin-policy')",
  table(
    'users',
    `id ${id} PRIMARY KEY, name VARCHAR(100) NOT NULL, username VARCHAR(30) COLLATE utf8mb4_bin NOT NULL UNIQUE, email VARCHAR(254) NOT NULL UNIQUE, passwordHash VARCHAR(255) NOT NULL, role ENUM('admin','barista') NOT NULL, isActive BOOLEAN NOT NULL DEFAULT 1 CHECK (isActive IN (0,1)), lastLoginAt DATETIME(3) NULL, ${timestamps}`,
  ),
  table(
    'sessions',
    `id ${id} PRIMARY KEY, tokenHash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE, userId ${id} NOT NULL, expiresAt DATETIME(3) NOT NULL, ${timestamps}, INDEX(expiresAt), FOREIGN KEY(userId) REFERENCES users(id) ON DELETE CASCADE`,
  ),
  table(
    'categories',
    `id ${id} PRIMARY KEY, name VARCHAR(80) NOT NULL, slug VARCHAR(255) COLLATE utf8mb4_bin NOT NULL UNIQUE, description VARCHAR(500) NOT NULL DEFAULT '', imageUrl TEXT NULL, sortOrder BIGINT UNSIGNED NOT NULL DEFAULT 0, isActive BOOLEAN NOT NULL DEFAULT 1 CHECK (isActive IN (0,1)), ${timestamps}, INDEX(isActive,sortOrder)`,
  ),
  table(
    'menu_groups',
    `id VARCHAR(32) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY, name VARCHAR(80) NOT NULL, description VARCHAR(500) NOT NULL DEFAULT '', sortOrder BIGINT UNSIGNED NOT NULL, ${timestamps}, INDEX(sortOrder,id)`,
  ),
  "INSERT IGNORE INTO menu_groups(id,name,description,sortOrder) VALUES ('brewing','Brewings y filtrados','',10),('hot','Bebidas Calientes','',20),('cold','Bebidas Frías','',30),('cocktails','Cócteles','',40),('food','Comida','',50)",
  table(
    'products',
    `id ${id} PRIMARY KEY, name VARCHAR(120) NOT NULL, slug VARCHAR(255) COLLATE utf8mb4_bin NOT NULL UNIQUE, description VARCHAR(1000) NOT NULL DEFAULT '', categoryId ${id} NOT NULL, menuGroup VARCHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'hot', pricingType ENUM('fixed','variant') NOT NULL, price ${money} NULL CHECK (price >= 0), imageUrl TEXT NULL, origin TEXT NULL, roastLevel TEXT NULL, tastingNotes JSON NOT NULL DEFAULT '[]' CHECK(JSON_TYPE(tastingNotes)='ARRAY'), extractionMethod TEXT NULL, temperature TEXT NULL, allergens JSON NOT NULL DEFAULT '[]' CHECK(JSON_TYPE(allergens)='ARRAY'), isSpecialty BOOLEAN NOT NULL DEFAULT 0 CHECK(isSpecialty IN (0,1)), isAvailable BOOLEAN NOT NULL DEFAULT 1 CHECK(isAvailable IN (0,1)), isVisible BOOLEAN NOT NULL DEFAULT 0 CHECK(isVisible IN (0,1)), isArchived BOOLEAN NOT NULL DEFAULT 0 CHECK(isArchived IN (0,1)), sortOrder BIGINT UNSIGNED NOT NULL DEFAULT 0, ${timestamps}, CHECK((pricingType='fixed' AND price IS NOT NULL) OR (pricingType='variant' AND price IS NULL)), FOREIGN KEY(categoryId) REFERENCES categories(id), CONSTRAINT fk_products_menu_group FOREIGN KEY(menuGroup) REFERENCES menu_groups(id), INDEX(isVisible,isArchived,isAvailable,sortOrder)`,
  ),
  "ALTER TABLE products ADD COLUMN IF NOT EXISTS menuGroup VARCHAR(32) CHARACTER SET ascii COLLATE ascii_bin NULL",
  "ALTER TABLE products MODIFY COLUMN menuGroup VARCHAR(32) CHARACTER SET ascii COLLATE ascii_bin NULL",
  "UPDATE products p JOIN categories c ON c.id=p.categoryId SET p.menuGroup=CASE WHEN c.slug LIKE '%filtrad%' OR c.slug LIKE '%brew%' THEN 'brewing' WHEN c.slug LIKE '%coctel%' OR c.slug LIKE '%cocktail%' THEN 'cocktails' WHEN c.slug LIKE '%fria%' OR c.slug LIKE '%cold%' THEN 'cold' WHEN c.slug LIKE '%comida%' OR c.slug LIKE '%food%' OR c.slug LIKE '%pastel%' THEN 'food' ELSE 'hot' END WHERE p.menuGroup IS NULL",
  "ALTER TABLE products MODIFY COLUMN menuGroup VARCHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'hot'",
  table(
    'product_categories',
    `productId ${id} NOT NULL, categoryId ${id} NOT NULL, sortOrder BIGINT UNSIGNED NOT NULL DEFAULT 0, createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), PRIMARY KEY(productId,categoryId), INDEX(categoryId,productId), FOREIGN KEY(productId) REFERENCES products(id) ON DELETE CASCADE, FOREIGN KEY(categoryId) REFERENCES categories(id) ON DELETE RESTRICT`,
  ),
  'INSERT IGNORE INTO product_categories(productId,categoryId,sortOrder) SELECT id,categoryId,0 FROM products',
  table(
    'product_variants',
    `productId ${id} NOT NULL, code VARCHAR(100) COLLATE utf8mb4_bin NOT NULL, name VARCHAR(255) NOT NULL, price ${money} NOT NULL CHECK(price>=0), isAvailable BOOLEAN NOT NULL DEFAULT 1 CHECK(isAvailable IN (0,1)), sortOrder BIGINT UNSIGNED NOT NULL DEFAULT 0, PRIMARY KEY(productId,code), FOREIGN KEY(productId) REFERENCES products(id) ON DELETE CASCADE`,
  ),
  table(
    'product_extras',
    `productId ${id} NOT NULL, code VARCHAR(100) COLLATE utf8mb4_bin NOT NULL, name VARCHAR(255) NOT NULL, price ${money} NOT NULL CHECK(price>=0), isAvailable BOOLEAN NOT NULL DEFAULT 1 CHECK(isAvailable IN (0,1)), maxQuantity BIGINT UNSIGNED NOT NULL DEFAULT 1 CHECK(maxQuantity>0), position INT UNSIGNED NOT NULL DEFAULT 0, PRIMARY KEY(productId,code), FOREIGN KEY(productId) REFERENCES products(id) ON DELETE CASCADE`,
  ),
  table(
    'coffee_types',
    `id ${id} PRIMARY KEY, name VARCHAR(255) NOT NULL, slug VARCHAR(255) COLLATE utf8mb4_bin NOT NULL UNIQUE, classification ENUM('species','variety') NOT NULL, scientificName TEXT NULL, description TEXT NOT NULL, origin TEXT NULL, flavorNotes JSON NOT NULL DEFAULT '[]' CHECK(JSON_TYPE(flavorNotes)='ARRAY'), imageUrl TEXT NULL, isPublished BOOLEAN NOT NULL DEFAULT 0 CHECK(isPublished IN (0,1)), sortOrder BIGINT UNSIGNED NOT NULL DEFAULT 0, ${timestamps}, INDEX(isPublished,sortOrder), INDEX(classification,isPublished,sortOrder)`,
  ),
  table(
    'orders',
    `id ${id} PRIMARY KEY, orderNumber BIGINT UNSIGNED NOT NULL UNIQUE CHECK(orderNumber>0), createdBy ${id} NOT NULL, orderType ENUM('dine_in','takeaway') NOT NULL, tableNumber VARCHAR(255) NULL, customerName VARCHAR(100) NULL, subtotal ${money} NOT NULL CHECK(subtotal>=0), discount ${money} NOT NULL DEFAULT 0 CHECK(discount>=0), total ${money} NOT NULL CHECK(total>=0), status ENUM('pending','preparing','ready','delivered','cancelled') NOT NULL DEFAULT 'pending', notes TEXT NULL, cancelReason TEXT NULL, cancelledBy ${id} NULL, cancelledAt DATETIME(3) NULL, deliveredAt DATETIME(3) NULL, ${timestamps}, CHECK((orderType='dine_in' AND tableNumber IS NOT NULL AND CHAR_LENGTH(TRIM(tableNumber))>0) OR (orderType='takeaway' AND tableNumber IS NULL)), FOREIGN KEY(createdBy) REFERENCES users(id), FOREIGN KEY(cancelledBy) REFERENCES users(id), INDEX(status,createdAt), INDEX(createdBy,createdAt)`,
  ),
  table(
    'order_items',
    `id ${id} PRIMARY KEY, orderId ${id} NOT NULL, position INT UNSIGNED NOT NULL, productId ${id} NULL, productName VARCHAR(255) NOT NULL, variantCode VARCHAR(100) NULL, variantName VARCHAR(255) NULL, quantity BIGINT UNSIGNED NOT NULL CHECK(quantity>0), unitPrice ${money} NOT NULL CHECK(unitPrice>=0), lineTotal ${money} NOT NULL CHECK(lineTotal>=0), notes TEXT NULL, UNIQUE(orderId,position), FOREIGN KEY(orderId) REFERENCES orders(id) ON DELETE CASCADE, FOREIGN KEY(productId) REFERENCES products(id) ON DELETE SET NULL`,
  ),
  table(
    'order_item_extras',
    `itemId ${id} NOT NULL, position INT UNSIGNED NOT NULL, code VARCHAR(100) NOT NULL, name VARCHAR(255) NOT NULL, unitPrice ${money} NOT NULL CHECK(unitPrice>=0), quantity BIGINT UNSIGNED NOT NULL CHECK(quantity>0), PRIMARY KEY(itemId,position), FOREIGN KEY(itemId) REFERENCES order_items(id) ON DELETE CASCADE`,
  ),
  table(
    'invoices',
    `id ${id} PRIMARY KEY, orderId ${id} NULL, invoiceNumber VARCHAR(255) NOT NULL, issuedAt DATETIME(3) NOT NULL, customer JSON NULL CHECK(customer IS NULL OR JSON_TYPE(customer)='OBJECT'), subtotal ${money} NOT NULL CHECK(subtotal>=0), discount ${money} NOT NULL DEFAULT 0 CHECK(discount>=0), tax ${money} NOT NULL DEFAULT 0 CHECK(tax>=0), total ${money} NOT NULL CHECK(total>=0), currency ENUM('USD') NOT NULL DEFAULT 'USD', paymentMethod TEXT NULL, status VARCHAR(255) NULL, notes TEXT NULL, createdBy ${id} NOT NULL, ${timestamps}, FOREIGN KEY(orderId) REFERENCES orders(id), FOREIGN KEY(createdBy) REFERENCES users(id), INDEX(invoiceNumber), INDEX(issuedAt)`,
  ),
  table(
    'invoice_items',
    `id ${id} PRIMARY KEY, invoiceId ${id} NOT NULL, position INT UNSIGNED NOT NULL, productId ${id} NULL, description TEXT NOT NULL, quantity DECIMAL(34,12) NOT NULL CHECK(quantity>0), unitPrice ${money} NOT NULL CHECK(unitPrice>=0), subtotal ${money} NOT NULL CHECK(subtotal>=0), UNIQUE(invoiceId,position), FOREIGN KEY(invoiceId) REFERENCES invoices(id) ON DELETE CASCADE, FOREIGN KEY(productId) REFERENCES products(id) ON DELETE SET NULL`,
  ),
  table(
    'audit_logs',
    `id ${id} PRIMARY KEY, actorUserId ${id} NULL, action VARCHAR(255) NOT NULL, entityType VARCHAR(255) NOT NULL, entityId ${id} NULL, changes JSON NULL, metadata JSON NULL, createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), FOREIGN KEY(actorUserId) REFERENCES users(id), INDEX(createdAt), INDEX(entityType,entityId), INDEX(actorUserId)`,
  ),
  table(
    'syrups',
    `id ${id} PRIMARY KEY, name VARCHAR(80) NOT NULL UNIQUE, price ${money} NOT NULL DEFAULT 0.75 CHECK(price>=0), isAvailable BOOLEAN NOT NULL DEFAULT 1 CHECK(isAvailable IN (0,1)), sortOrder BIGINT UNSIGNED NOT NULL DEFAULT 0, ${timestamps}, INDEX(isAvailable,sortOrder)`,
  ),
];
export const applicationTables = [
  'users',
  'categories',
  'products',
  'product_categories',
  'product_variants',
  'product_extras',
  'coffee_types',
  'syrups',
  'orders',
  'order_items',
  'order_item_extras',
  'invoices',
  'invoice_items',
  'audit_logs',
  'sessions',
] as const;
