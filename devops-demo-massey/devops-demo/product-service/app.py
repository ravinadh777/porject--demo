import os
import time
from datetime import datetime
from flask import Flask, jsonify, request
from flask_cors import CORS
from pymongo import MongoClient, DESCENDING
from bson import ObjectId
from bson.errors import InvalidId
from prometheus_client import Counter, Histogram, generate_latest, CONTENT_TYPE_LATEST, CollectorRegistry, multiprocess
import logging

# ─── Configuration ──────────────────────────────────────────────────────────
logging.basicConfig(level=logging.INFO, format='%(asctime)s %(levelname)s %(message)s')
logger = logging.getLogger(__name__)

app = Flask(__name__)
CORS(app)

PORT = int(os.environ.get('PORT', 5002))
MONGO_URI = os.environ.get('MONGO_URI', 'mongodb://mongodb:27017/devops_demo')

# ─── Prometheus Metrics ─────────────────────────────────────────────────────
REQUEST_COUNT = Counter(
    'product_service_http_requests_total',
    'Total HTTP requests',
    ['method', 'endpoint', 'status_code']
)
REQUEST_LATENCY = Histogram(
    'product_service_http_request_duration_seconds',
    'HTTP request latency',
    ['method', 'endpoint'],
    buckets=[0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5]
)
START_TIME = time.time()

# ─── Database ───────────────────────────────────────────────────────────────
db_client = None
db = None

def get_db():
    global db_client, db
    if db is None:
        try:
            db_client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=5000)
            db_client.server_info()
            db = db_client['devops_demo']
            db.products.create_index([('name', 'text'), ('description', 'text')])
            db.products.create_index([('category', 1)])
            logger.info(f"✅ MongoDB connected: {MONGO_URI}")
        except Exception as e:
            logger.warning(f"⚠️  MongoDB not available: {e}")
    return db

# ─── Helpers ────────────────────────────────────────────────────────────────
def serialize(doc):
    if doc is None:
        return None
    doc['_id'] = str(doc['_id'])
    if 'createdAt' in doc:
        doc['createdAt'] = doc['createdAt'].isoformat()
    if 'updatedAt' in doc:
        doc['updatedAt'] = doc['updatedAt'].isoformat()
    return doc

def validate_object_id(id_str):
    try:
        return ObjectId(id_str)
    except (InvalidId, TypeError):
        return None

# ─── Middleware ─────────────────────────────────────────────────────────────
@app.before_request
def start_timer():
    request._start_time = time.time()

@app.after_request
def record_metrics(response):
    if request.path != '/metrics':
        duration = time.time() - getattr(request, '_start_time', time.time())
        REQUEST_COUNT.labels(
            method=request.method,
            endpoint=request.path,
            status_code=response.status_code
        ).inc()
        REQUEST_LATENCY.labels(
            method=request.method,
            endpoint=request.path
        ).observe(duration)
    return response

# ─── Routes ─────────────────────────────────────────────────────────────────
@app.route('/health')
def health():
    database = get_db()
    return jsonify({
        'status': 'ok',
        'service': 'product-service',
        'version': '1.0.0',
        'timestamp': datetime.utcnow().isoformat(),
        'uptime': time.time() - START_TIME,
        'mongoStatus': 'connected' if database is not None else 'disconnected',
    })

@app.route('/metrics')
def metrics():
    return generate_latest(), 200, {'Content-Type': CONTENT_TYPE_LATEST}

@app.route('/')
def root():
    return jsonify({'service': 'product-service', 'status': 'running'})

# GET all products
@app.route('/api/products', methods=['GET'])
def get_products():
    database = get_db()
    if database is None:
        return jsonify({'products': [], 'total': 0, 'message': 'DB unavailable'}), 200

    search = request.args.get('search')
    category = request.args.get('category')
    limit = int(request.args.get('limit', 100))
    skip = int(request.args.get('skip', 0))

    query = {}
    if search:
        query['$text'] = {'$search': search}
    if category:
        query['category'] = category

    try:
        products = list(
            database.products.find(query)
            .sort('createdAt', DESCENDING)
            .limit(limit)
            .skip(skip)
        )
        total = database.products.count_documents(query)
        return jsonify({
            'products': [serialize(p) for p in products],
            'total': total,
            'limit': limit,
            'skip': skip,
        })
    except Exception as e:
        logger.error(f"Error fetching products: {e}")
        return jsonify({'error': str(e)}), 500

# GET single product
@app.route('/api/products/<product_id>', methods=['GET'])
def get_product(product_id):
    oid = validate_object_id(product_id)
    if not oid:
        return jsonify({'error': 'Invalid product ID'}), 400

    database = get_db()
    if database is None:
        return jsonify({'error': 'Database unavailable'}), 503

    try:
        product = database.products.find_one({'_id': oid})
        if not product:
            return jsonify({'error': 'Product not found'}), 404
        return jsonify({'product': serialize(product)})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# POST create product
@app.route('/api/products', methods=['POST'])
def create_product():
    data = request.get_json()
    if not data:
        return jsonify({'error': 'Request body required'}), 400

    name = data.get('name', '').strip()
    price = data.get('price')

    if not name:
        return jsonify({'error': 'Product name is required'}), 400
    if price is None:
        return jsonify({'error': 'Price is required'}), 400
    try:
        price = float(price)
        if price < 0:
            raise ValueError()
    except ValueError:
        return jsonify({'error': 'Price must be a non-negative number'}), 400

    database = get_db()
    if database is None:
        return jsonify({'error': 'Database unavailable'}), 503

    try:
        now = datetime.utcnow()
        doc = {
            'name': name,
            'description': data.get('description', '').strip(),
            'price': price,
            'category': data.get('category', 'Other'),
            'stock': int(data.get('stock', 0)),
            'createdAt': now,
            'updatedAt': now,
        }
        result = database.products.insert_one(doc)
        doc['_id'] = str(result.inserted_id)
        doc['createdAt'] = now.isoformat()
        doc['updatedAt'] = now.isoformat()
        return jsonify({'product': doc, 'message': 'Product created successfully'}), 201
    except Exception as e:
        logger.error(f"Error creating product: {e}")
        return jsonify({'error': str(e)}), 500

# PUT update product
@app.route('/api/products/<product_id>', methods=['PUT'])
def update_product(product_id):
    oid = validate_object_id(product_id)
    if not oid:
        return jsonify({'error': 'Invalid product ID'}), 400

    data = request.get_json()
    if not data:
        return jsonify({'error': 'Request body required'}), 400

    database = get_db()
    if database is None:
        return jsonify({'error': 'Database unavailable'}), 503

    try:
        update = {'updatedAt': datetime.utcnow()}
        for field in ['name', 'description', 'category']:
            if field in data:
                update[field] = str(data[field]).strip()
        if 'price' in data:
            update['price'] = float(data['price'])
        if 'stock' in data:
            update['stock'] = int(data['stock'])

        result = database.products.find_one_and_update(
            {'_id': oid},
            {'$set': update},
            return_document=True
        )
        if not result:
            return jsonify({'error': 'Product not found'}), 404
        return jsonify({'product': serialize(result), 'message': 'Product updated successfully'})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# DELETE product
@app.route('/api/products/<product_id>', methods=['DELETE'])
def delete_product(product_id):
    oid = validate_object_id(product_id)
    if not oid:
        return jsonify({'error': 'Invalid product ID'}), 400

    database = get_db()
    if database is None:
        return jsonify({'error': 'Database unavailable'}), 503

    try:
        result = database.products.delete_one({'_id': oid})
        if result.deleted_count == 0:
            return jsonify({'error': 'Product not found'}), 404
        return jsonify({'message': 'Product deleted successfully', 'productId': product_id})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# ─── Error Handlers ─────────────────────────────────────────────────────────
@app.errorhandler(404)
def not_found(e):
    return jsonify({'error': 'Route not found'}), 404

@app.errorhandler(500)
def server_error(e):
    return jsonify({'error': 'Internal server error'}), 500

# ─── Entry Point ────────────────────────────────────────────────────────────
if __name__ == '__main__':
    get_db()
    app.run(host='0.0.0.0', port=PORT, debug=False)
