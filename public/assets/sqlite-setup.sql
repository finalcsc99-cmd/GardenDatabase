-- SQLite translation of Garden_Management_SQL_base.sql (for the in-browser playground).
-- Changes from the MySQL original:
--   * no CREATE SCHEMA / USE (SQLite has a single database)
--   * PLANT.product_id foreign key declared inline instead of ALTER TABLE ... ADD FOREIGN KEY
--   * GROUP_CONCAT(x ORDER BY .. SEPARATOR ', ') -> GROUP_CONCAT(x, ', ') over an ordered subquery
--   * CONCAT(a, ' ', b) -> a || ' ' || b
--   * SHOW INDEX / EXPLAIN omitted
PRAGMA foreign_keys = ON;

CREATE TABLE HARVEST (
  plant_product_id INT,
  plant_product_name VARCHAR(100),
  harvested_amount INT,
  PRIMARY KEY (plant_product_id)
);

CREATE TABLE PLANT (
  plant_ID INT,
  latin_name VARCHAR(100),
  colloquial_name VARCHAR(100),
  elevation INT,
  precipitation INT,
  sunlight VARCHAR(30),
  num_harvests INT,
  product_id INT,
  PRIMARY KEY (plant_ID),
  FOREIGN KEY (product_id) REFERENCES HARVEST(plant_product_id)
);

CREATE TABLE MARKET_STALLS (
  vendor_name VARCHAR(100),
  stall_id INT,
  stall_number INT,
  street_num INT,
  street_name VARCHAR(100),
  city VARCHAR(100),
  state VARCHAR(50),
  country VARCHAR(50),
  zip VARCHAR(10),
  PRIMARY KEY (stall_id)
);

CREATE TABLE STALL_INVENTORY (
  product_id INT,
  product_name VARCHAR(100),
  amount INT,
  stall_id INT,
  PRIMARY KEY (product_id),
  FOREIGN KEY (product_id) REFERENCES HARVEST(plant_product_id),
  FOREIGN KEY (stall_id) REFERENCES MARKET_STALLS(stall_id)
);

CREATE TABLE WATER_ALLOTMENT (
  watering_frequency INT,
  p_ID INT,
  PRIMARY KEY (watering_frequency),
  FOREIGN KEY (p_ID) REFERENCES PLANT(plant_ID)
);

CREATE TABLE GARDENER (
  employee_id INT,
  first_name VARCHAR(50),
  middle_name VARCHAR(50),
  last_name VARCHAR(50),
  salary DECIMAL(10,2),
  house_number INT,
  street_name VARCHAR(100),
  apartment_num VARCHAR(10),
  city VARCHAR(100),
  state VARCHAR(100),
  country VARCHAR(50),
  zip_code VARCHAR(10),
  date_of_birth DATE,
  schedule VARCHAR(100),
  stall_id INT,
  watering_frequency INT,
  PRIMARY KEY (employee_id),
  FOREIGN KEY (stall_id) REFERENCES MARKET_STALLS(stall_id),
  FOREIGN KEY (watering_frequency) REFERENCES WATER_ALLOTMENT(watering_frequency)
);

CREATE TABLE GARDEN_PLOT (
  minimum_gardeners_needed INT,
  garden_plot_id INT,
  p_ID INT,
  PRIMARY KEY (garden_plot_id),
  FOREIGN KEY (p_ID) REFERENCES PLANT(plant_ID)
);

CREATE TABLE CARETAKER (
  p_ID INT, employee_id INT,
  PRIMARY KEY (p_ID, employee_id),
  FOREIGN KEY (p_ID) REFERENCES PLANT(plant_ID),
  FOREIGN KEY (employee_id) REFERENCES GARDENER(employee_id)
);

CREATE TABLE LISTING (
  p_ID INT, stall_id INT,
  PRIMARY KEY (p_ID, stall_id),
  FOREIGN KEY (p_ID) REFERENCES PLANT(plant_ID),
  FOREIGN KEY (stall_id) REFERENCES MARKET_STALLS(stall_id)
);

CREATE TABLE WORK_SCHEDULED (
  garden_plot_id INT, employee_id INT,
  PRIMARY KEY (garden_plot_id, employee_id),
  FOREIGN KEY (garden_plot_id) REFERENCES GARDEN_PLOT(garden_plot_id),
  FOREIGN KEY (employee_id) REFERENCES GARDENER(employee_id)
);

CREATE TABLE PLANT_CATEGORY (
  category VARCHAR(50), p_ID INT,
  PRIMARY KEY (category, p_ID),
  FOREIGN KEY (p_ID) REFERENCES PLANT(plant_ID)
);

CREATE TABLE PLANT_SEASONS_GROWING (
  seasons_growing VARCHAR(20), p_ID INT,
  PRIMARY KEY (seasons_growing, p_ID),
  FOREIGN KEY (p_ID) REFERENCES PLANT(plant_ID)
);

CREATE TABLE GARDENER_ADDRESS (
  address VARCHAR(200), employee_id INT,
  PRIMARY KEY (address, employee_id),
  FOREIGN KEY (employee_id) REFERENCES GARDENER(employee_id)
);

CREATE TABLE GARDENER_PHONE_NUMBER (
  phone_number VARCHAR(20), employee_id INT,
  PRIMARY KEY (phone_number, employee_id),
  FOREIGN KEY (employee_id) REFERENCES GARDENER(employee_id)
);

CREATE TABLE MARKET_STALLS_PAYMENT_METHOD (
  payment_method VARCHAR(30), stall_id INT,
  PRIMARY KEY (payment_method, stall_id),
  FOREIGN KEY (stall_id) REFERENCES MARKET_STALLS(stall_id)
);

CREATE TABLE GARDEN_PLOT_ACTIVE_SEASON (
  active_season VARCHAR(20), garden_plot_id INT,
  PRIMARY KEY (active_season, garden_plot_id),
  FOREIGN KEY (garden_plot_id) REFERENCES GARDEN_PLOT(garden_plot_id)
);

CREATE TABLE WATER_ALLOTMENT_WATER_AMOUNT (
  water_amount DECIMAL(8,2), watering_frequency INT,
  PRIMARY KEY (water_amount, watering_frequency),
  FOREIGN KEY (watering_frequency) REFERENCES WATER_ALLOTMENT(watering_frequency)
);

INSERT INTO HARVEST (plant_product_id, plant_product_name, harvested_amount) VALUES
  (1, 'Roma Tomatoes', 120), (2, 'Basil Leaves', 60), (3, 'Sweet Corn', 200);

INSERT INTO PLANT (plant_ID, latin_name, colloquial_name, elevation, precipitation, sunlight, num_harvests, product_id) VALUES
  (1, 'Solanum lycopersicum', 'Tomato', 300, 800, 'Full sun', 3, 1),
  (2, 'Ocimum basilicum', 'Basil', 200, 600, 'Partial sun', 5, 2),
  (3, 'Zea mays', 'Corn', 250, 700, 'Full sun', 1, 3);

INSERT INTO MARKET_STALLS (vendor_name, stall_id, stall_number, street_num, street_name, city, state, country, zip) VALUES
  ('Green Thumb Produce', 1, 12, 45, 'Main Street', 'Kingston', 'RI', 'USA', '02881'),
  ('Harvest Hollow', 2, 7, 100, 'Market Square', 'Providence', 'RI', 'USA', '02903');

INSERT INTO STALL_INVENTORY (product_id, product_name, amount, stall_id) VALUES
  (1, 'Roma Tomatoes', 80, 1), (2, 'Basil Leaves', 40, 1), (3, 'Sweet Corn', 150, 2);

INSERT INTO WATER_ALLOTMENT (watering_frequency, p_ID) VALUES (2, 1), (3, 2), (1, 3);

INSERT INTO GARDENER (employee_id, first_name, middle_name, last_name, salary, house_number, street_name, apartment_num, city, state, country, zip_code, date_of_birth, schedule, stall_id, watering_frequency) VALUES
  (1, 'Maria', 'Elena', 'Lopez', 42000.00, 12, 'Elm Street', NULL, 'Kingston', 'RI', 'USA', '02881', '1990-04-12', 'Mon-Fri 8am-4pm', 1, 2),
  (2, 'James', 'Alan', 'Carter', 38500.50, 88, 'Oak Avenue', '2B', 'Providence', 'RI', 'USA', '02903', '1985-09-30', 'Tue-Sat 7am-3pm', 2, 3);

INSERT INTO GARDEN_PLOT (minimum_gardeners_needed, garden_plot_id, p_ID) VALUES (2, 1, 1), (1, 2, 2), (3, 3, 3);
INSERT INTO CARETAKER (p_ID, employee_id) VALUES (1, 1), (2, 1), (3, 2);
INSERT INTO LISTING (p_ID, stall_id) VALUES (1, 1), (2, 1), (3, 2);
INSERT INTO WORK_SCHEDULED (garden_plot_id, employee_id) VALUES (1, 1), (2, 1), (3, 2);
INSERT INTO PLANT_CATEGORY (category, p_ID) VALUES ('Vegetable', 1), ('Herb', 2), ('Grain', 3);
INSERT INTO PLANT_SEASONS_GROWING (seasons_growing, p_ID) VALUES ('Summer', 1), ('Spring', 2), ('Summer', 2), ('Summer', 3);
INSERT INTO GARDENER_ADDRESS (address, employee_id) VALUES
  ('12 Elm Street, Kingston, RI 02881', 1), ('88 Oak Avenue Apt 2B, Providence, RI 02903', 2);
INSERT INTO GARDENER_PHONE_NUMBER (phone_number, employee_id) VALUES ('401-555-0101', 1), ('401-555-0102', 2);
INSERT INTO MARKET_STALLS_PAYMENT_METHOD (payment_method, stall_id) VALUES ('Cash', 1), ('Credit Card', 1), ('Cash', 2);
INSERT INTO GARDEN_PLOT_ACTIVE_SEASON (active_season, garden_plot_id) VALUES ('Summer', 1), ('Spring', 2), ('Summer', 3);
INSERT INTO WATER_ALLOTMENT_WATER_AMOUNT (water_amount, watering_frequency) VALUES (1.50, 1), (2.00, 2), (2.50, 3);

CREATE INDEX idx_plant_colloquial_name ON PLANT (colloquial_name);
CREATE INDEX idx_plant_latin_name ON PLANT (latin_name);
CREATE INDEX idx_plant_sunlight_precip ON PLANT (sunlight, precipitation);
CREATE INDEX idx_gardener_name ON GARDENER (last_name, first_name);
CREATE INDEX idx_stall_vendor_name ON MARKET_STALLS (vendor_name);
CREATE INDEX idx_stall_city_state ON MARKET_STALLS (city, state);
CREATE INDEX idx_stall_inventory_product_name ON STALL_INVENTORY (product_name);

CREATE VIEW v_plant_overview AS
SELECT p.plant_ID, p.colloquial_name, p.latin_name, p.sunlight,
       p.elevation, p.precipitation, p.num_harvests,
       h.plant_product_name,
       (SELECT GROUP_CONCAT(category, ', ') FROM
          (SELECT pc.category FROM PLANT_CATEGORY pc WHERE pc.p_ID = p.plant_ID ORDER BY pc.category)) AS categories,
       (SELECT GROUP_CONCAT(seasons_growing, ', ') FROM
          (SELECT psg.seasons_growing FROM PLANT_SEASONS_GROWING psg WHERE psg.p_ID = p.plant_ID ORDER BY psg.seasons_growing)) AS growing_seasons
FROM PLANT p
LEFT JOIN HARVEST h ON p.product_id = h.plant_product_id;

CREATE VIEW v_understaffed_plots AS
SELECT gp.garden_plot_id, p.colloquial_name,
       gp.minimum_gardeners_needed,
       COUNT(ws.employee_id) AS assigned_gardeners,
       gp.minimum_gardeners_needed - COUNT(ws.employee_id) AS gardeners_needed
FROM GARDEN_PLOT gp
JOIN PLANT p ON gp.p_ID = p.plant_ID
LEFT JOIN WORK_SCHEDULED ws ON gp.garden_plot_id = ws.garden_plot_id
GROUP BY gp.garden_plot_id, p.colloquial_name, gp.minimum_gardeners_needed
HAVING COUNT(ws.employee_id) < gp.minimum_gardeners_needed;

CREATE VIEW v_gardener_roster AS
SELECT g.employee_id,
       g.first_name || ' ' || g.last_name AS full_name,
       g.schedule,
       (SELECT GROUP_CONCAT(phone_number, ', ') FROM (SELECT phone_number FROM GARDENER_PHONE_NUMBER gpn
          WHERE gpn.employee_id = g.employee_id ORDER BY phone_number)) AS phone_number,
       ms.vendor_name AS assigned_stall,
       (SELECT COUNT(*) FROM CARETAKER c WHERE c.employee_id = g.employee_id) AS plants_cared_for
FROM GARDENER g
LEFT JOIN MARKET_STALLS ms ON g.stall_id = ms.stall_id;

CREATE VIEW v_stall_inventory_detail AS
SELECT ms.stall_id, ms.vendor_name, ms.stall_number, ms.city, ms.state,
       si.product_name, si.amount,
       (SELECT GROUP_CONCAT(payment_method, ', ') FROM
          (SELECT m.payment_method FROM MARKET_STALLS_PAYMENT_METHOD m WHERE m.stall_id = ms.stall_id ORDER BY m.payment_method)) AS payment_methods
FROM MARKET_STALLS ms
JOIN STALL_INVENTORY si ON ms.stall_id = si.stall_id;

CREATE VIEW v_watering_schedule AS
SELECT p.plant_ID, p.colloquial_name,
       wa.watering_frequency, wawa.water_amount
FROM PLANT p
JOIN WATER_ALLOTMENT wa ON p.plant_ID = wa.p_ID
LEFT JOIN WATER_ALLOTMENT_WATER_AMOUNT wawa
  ON wa.watering_frequency = wawa.watering_frequency;

CREATE VIEW v_harvest_vs_stock AS
SELECT h.plant_product_id, h.plant_product_name, h.harvested_amount,
       COALESCE(SUM(si.amount), 0) AS stocked_at_stalls,
       h.harvested_amount - COALESCE(SUM(si.amount), 0) AS remaining
FROM HARVEST h
LEFT JOIN STALL_INVENTORY si ON h.plant_product_id = si.product_id
GROUP BY h.plant_product_id, h.plant_product_name, h.harvested_amount;
