/**
 * Madhuban Restaurant — Canonical Seed Data
 * Mirrors the exact Supabase SQL script provided by the owner, using crisp
 * unique local photography for every dish.
 */
(function () {
  const RESTAURANT_ID = "11111111-1111-4111-8111-111111111111";

  const CATEGORIES = [
    { id: "c0000000-0000-4000-8000-000000000001", restaurant_id: RESTAURANT_ID, name: "Starters", sort_order: 1, is_active: true },
    { id: "c0000000-0000-4000-8000-000000000002", restaurant_id: RESTAURANT_ID, name: "Main Course - Veg", sort_order: 2, is_active: true },
    { id: "c0000000-0000-4000-8000-000000000003", restaurant_id: RESTAURANT_ID, name: "Main Course - Non Veg", sort_order: 3, is_active: true },
    { id: "c0000000-0000-4000-8000-000000000004", restaurant_id: RESTAURANT_ID, name: "Rice & Biryani", sort_order: 4, is_active: true },
    { id: "c0000000-0000-4000-8000-000000000005", restaurant_id: RESTAURANT_ID, name: "Indian Breads", sort_order: 5, is_active: true },
    { id: "c0000000-0000-4000-8000-000000000006", restaurant_id: RESTAURANT_ID, name: "Desserts", sort_order: 6, is_active: true },
    { id: "c0000000-0000-4000-8000-000000000007", restaurant_id: RESTAURANT_ID, name: "Beverages", sort_order: 7, is_active: true }
  ];

  // Local image map keyed by lowercase dish name (relative to project root)
  const LOCAL_DISH_IMAGES = {
    "paneer tikka": "assets/images/paneer-tikka.jpg",
    "veg manchurian": "assets/images/veg-manchurian.jpg",
    "paneer butter masala": "assets/images/paneer-butter-masala.jpg",
    "dal makhani": "assets/images/dal-makhani.jpg",
    "chicken handi": "assets/images/chicken-handi.jpg",
    "butter chicken": "assets/images/butter-chicken.jpg",
    "veg dum biryani": "assets/images/veg-dum-biryani.jpg",
    "chicken biryani": "assets/images/chicken-biryani.jpg",
    "butter naan": "assets/images/butter-naan.jpg",
    "tandoori roti": "assets/images/tandoori-roti.jpg",
    "gulab jamun": "assets/images/gulab-jamun.jpg",
    "mango lassi": "assets/images/mango-lassi.jpg"
  };

  // Duplicate URLs from the original SQL seed — upgrade automatically to unique local dish images
  const DUPLICATED_SEED_URLS = new Set([
    "https://images.unsplash.com/photo-1601050690597-df0568f70950",
    "https://images.unsplash.com/photo-1603894584373-5ac82b2ae398",
    "https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8",
    "https://images.unsplash.com/photo-1631452180519-c014fe946bc7",
    "https://images.unsplash.com/photo-1546833999-b9f581a1996d",
    "https://images.unsplash.com/photo-1589302168068-964664d93dc0",
    "https://images.unsplash.com/photo-1563379091339-03246963d51a",
    "https://images.unsplash.com/photo-1666190092159-6b7b0e7c4a3d",
    "https://images.unsplash.com/photo-1546173159-315724a31696"
  ]);

  const PRODUCTS = [
    {
      id: "d0000000-0000-4000-8000-000000000001",
      restaurant_id: RESTAURANT_ID,
      category_id: "c0000000-0000-4000-8000-000000000001",
      name: "Paneer Tikka",
      description: "Smoky cottage cheese cubes marinated in hung curd and aromatic tandoori spices, served with mint chutney.",
      price: 299,
      is_veg: true,
      is_available: true,
      image_url: "assets/images/paneer-tikka.jpg"
    },
    {
      id: "d0000000-0000-4000-8000-000000000002",
      restaurant_id: RESTAURANT_ID,
      category_id: "c0000000-0000-4000-8000-000000000001",
      name: "Veg Manchurian",
      description: "Crispy golden vegetable dumplings tossed in a glossy ginger-garlic Indo-Chinese sauce with toasted sesame.",
      price: 229,
      is_veg: true,
      is_available: true,
      image_url: "assets/images/veg-manchurian.jpg"
    },
    {
      id: "d0000000-0000-4000-8000-000000000003",
      restaurant_id: RESTAURANT_ID,
      category_id: "c0000000-0000-4000-8000-000000000002",
      name: "Paneer Butter Masala",
      description: "Velvety cottage cheese simmered in a rich, slow-reduced tomato, cashew, and cultured butter gravy.",
      price: 299,
      is_veg: true,
      is_available: true,
      image_url: "assets/images/paneer-butter-masala.jpg"
    },
    {
      id: "d0000000-0000-4000-8000-000000000004",
      restaurant_id: RESTAURANT_ID,
      category_id: "c0000000-0000-4000-8000-000000000002",
      name: "Dal Makhani",
      description: "Heirloom black lentils slow-cooked overnight over charcoal, finished with fresh cream and golden butter.",
      price: 249,
      is_veg: true,
      is_available: true,
      image_url: "assets/images/dal-makhani.jpg"
    },
    {
      id: "d0000000-0000-4000-8000-000000000005",
      restaurant_id: RESTAURANT_ID,
      category_id: "c0000000-0000-4000-8000-000000000003",
      name: "Chicken Handi",
      description: "Traditional earthen-pot chicken curry braised with freshly ground whole spices, ginger juliennes, and cream.",
      price: 379,
      is_veg: false,
      is_available: true,
      image_url: "assets/images/chicken-handi.jpg"
    },
    {
      id: "d0000000-0000-4000-8000-000000000006",
      restaurant_id: RESTAURANT_ID,
      category_id: "c0000000-0000-4000-8000-000000000003",
      name: "Butter Chicken",
      description: "Char-grilled tandoori chicken folded into a silky, smoky tomato makhani gravy with fenugreek aroma.",
      price: 399,
      is_veg: false,
      is_available: true,
      image_url: "assets/images/butter-chicken.jpg"
    },
    {
      id: "d0000000-0000-4000-8000-000000000007",
      restaurant_id: RESTAURANT_ID,
      category_id: "c0000000-0000-4000-8000-000000000004",
      name: "Veg Dum Biryani",
      description: "Long-grain saffron basmati rice layered with seasonal vegetables, roasted cashews, and royal biryani spices.",
      price: 249,
      is_veg: true,
      is_available: true,
      image_url: "assets/images/veg-dum-biryani.jpg"
    },
    {
      id: "d0000000-0000-4000-8000-000000000008",
      restaurant_id: RESTAURANT_ID,
      category_id: "c0000000-0000-4000-8000-000000000004",
      name: "Chicken Biryani",
      description: "Aromatic dum-sealed chicken biryani with caramelized onions, mint, egg, and house-blended garam masala.",
      price: 329,
      is_veg: false,
      is_available: true,
      image_url: "assets/images/chicken-biryani.jpg"
    },
    {
      id: "d0000000-0000-4000-8000-000000000009",
      restaurant_id: RESTAURANT_ID,
      category_id: "c0000000-0000-4000-8000-000000000005",
      name: "Butter Naan",
      description: "Pillowy clay-oven baked leavened flatbread brushed generously with melted golden butter.",
      price: 69,
      is_veg: true,
      is_available: true,
      image_url: "assets/images/butter-naan.jpg"
    },
    {
      id: "d0000000-0000-4000-8000-000000000010",
      restaurant_id: RESTAURANT_ID,
      category_id: "c0000000-0000-4000-8000-000000000005",
      name: "Tandoori Roti",
      description: "Crisp-edged traditional whole wheat flatbread baked hot against the walls of our earthen tandoor.",
      price: 25,
      is_veg: true,
      is_available: true,
      image_url: "assets/images/tandoori-roti.jpg"
    },
    {
      id: "d0000000-0000-4000-8000-000000000011",
      restaurant_id: RESTAURANT_ID,
      category_id: "c0000000-0000-4000-8000-000000000006",
      name: "Gulab Jamun",
      description: "Warm caramelized milk-solid dumplings steeped in cardamom rose syrup, garnished with slivered pistachios.",
      price: 99,
      is_veg: true,
      is_available: true,
      image_url: "assets/images/gulab-jamun.jpg"
    },
    {
      id: "d0000000-0000-4000-8000-000000000012",
      restaurant_id: RESTAURANT_ID,
      category_id: "c0000000-0000-4000-8000-000000000007",
      name: "Mango Lassi",
      description: "Chilled thick Alphonso mango yoghurt drink topped with saffron strands and crushed green pistachios.",
      price: 119,
      is_veg: true,
      is_available: true,
      image_url: "assets/images/mango-lassi.jpg"
    }
  ];

  const TABLES = Array.from({ length: 10 }, (_, i) => {
    const code = "T" + String(i + 1).padStart(2, "0");
    return {
      id: `e0000000-0000-4000-8000-0000000000${String(i + 1).padStart(2, "0")}`,
      restaurant_id: RESTAURANT_ID,
      table_code: code,
      is_active: true
    };
  });

  const now = Date.now();
  const DEMO_ORDERS = [
    {
      id: "f0000000-0000-4000-8000-000000000001",
      restaurant_id: RESTAURANT_ID,
      table_id: TABLES[2].id,
      table_code: "T03",
      customer_name: "Aarav Sharma",
      customer_phone: "9876543210",
      order_type: "dine_in",
      total: 1046,
      status: "preparing",
      notes: "Less spicy for Paneer Butter Masala, extra mint chutney.",
      created_at: new Date(now - 18 * 60 * 1000).toISOString(),
      order_items: [
        { id: "oi-1", product_id: PRODUCTS[0].id, product_name: "Paneer Tikka", unit_price: 299, quantity: 1, subtotal: 299 },
        { id: "oi-2", product_id: PRODUCTS[2].id, product_name: "Paneer Butter Masala", unit_price: 299, quantity: 1, subtotal: 299 },
        { id: "oi-3", product_id: PRODUCTS[8].id, product_name: "Butter Naan", unit_price: 69, quantity: 3, subtotal: 207 },
        { id: "oi-4", product_id: PRODUCTS[11].id, product_name: "Mango Lassi", unit_price: 119, quantity: 2, subtotal: 238 }
      ]
    },
    {
      id: "f0000000-0000-4000-8000-000000000002",
      restaurant_id: RESTAURANT_ID,
      table_id: TABLES[6].id,
      table_code: "T07",
      customer_name: "Priya Deshmukh",
      customer_phone: "9123456789",
      order_type: "dine_in",
      total: 827,
      status: "pending",
      notes: "Serve Chicken Biryani with extra raita.",
      created_at: new Date(now - 4 * 60 * 1000).toISOString(),
      order_items: [
        { id: "oi-5", product_id: PRODUCTS[5].id, product_name: "Butter Chicken", unit_price: 399, quantity: 1, subtotal: 399 },
        { id: "oi-6", product_id: PRODUCTS[7].id, product_name: "Chicken Biryani", unit_price: 329, quantity: 1, subtotal: 329 },
        { id: "oi-7", product_id: PRODUCTS[10].id, product_name: "Gulab Jamun", unit_price: 99, quantity: 1, subtotal: 99 }
      ]
    },
    {
      id: "f0000000-0000-4000-8000-000000000003",
      restaurant_id: RESTAURANT_ID,
      table_id: TABLES[0].id,
      table_code: "T01",
      customer_name: "Rohan Kulkarni",
      customer_phone: "",
      order_type: "dine_in",
      total: 747,
      status: "completed",
      notes: "",
      created_at: new Date(now - 75 * 60 * 1000).toISOString(),
      order_items: [
        { id: "oi-8", product_id: PRODUCTS[3].id, product_name: "Dal Makhani", unit_price: 249, quantity: 1, subtotal: 249 },
        { id: "oi-9", product_id: PRODUCTS[6].id, product_name: "Veg Dum Biryani", unit_price: 249, quantity: 1, subtotal: 249 },
        { id: "oi-10", product_id: PRODUCTS[1].id, product_name: "Veg Manchurian", unit_price: 229, quantity: 1, subtotal: 229 },
        { id: "oi-11", product_id: PRODUCTS[9].id, product_name: "Tandoori Roti", unit_price: 25, quantity: 4, subtotal: 100 }
      ]
    }
  ];

  // Fix accurate demo totals
  DEMO_ORDERS.forEach((order) => {
    order.total = order.order_items.reduce((sum, item) => sum + item.unit_price * item.quantity, 0);
  });

  window.MADHUBAN_SEED = {
    RESTAURANT: {
      id: RESTAURANT_ID,
      name: "Madhuban Restaurant",
      slug: "madhuban-restaurant",
      logo_url: "public/madhuban-logo.svg",
      cover_url: "assets/images/hero-feast.jpg",
      description: "Good Food. Good Mood. Authentic Indian flavours crafted with heirloom spices, clay-oven warmth, and timeless hospitality.",
      primary_color: "#D9A441",
      is_active: true
    },
    CATEGORIES,
    PRODUCTS,
    TABLES,
    DEMO_ORDERS,
    LOCAL_DISH_IMAGES,
    DUPLICATED_SEED_URLS
  };
})();
