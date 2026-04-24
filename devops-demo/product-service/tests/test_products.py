import pytest
import json
from unittest.mock import patch, MagicMock
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Patch pymongo before importing app
with patch('pymongo.MongoClient') as mock_client:
    mock_client.return_value.server_info.side_effect = Exception("No DB in test")
    from app import app


@pytest.fixture
def client():
    app.config['TESTING'] = True
    with app.test_client() as c:
        yield c


class TestHealth:
    def test_health_returns_ok(self, client):
        res = client.get('/health')
        assert res.status_code == 200
        data = json.loads(res.data)
        assert data['status'] == 'ok'
        assert data['service'] == 'product-service'

    def test_root_returns_service_info(self, client):
        res = client.get('/')
        assert res.status_code == 200
        data = json.loads(res.data)
        assert data['service'] == 'product-service'


class TestProductsNoDb:
    """Tests that work without a database connection."""

    def test_get_products_no_db_returns_empty(self, client):
        res = client.get('/api/products')
        assert res.status_code == 200
        data = json.loads(res.data)
        assert 'products' in data

    def test_post_product_missing_name(self, client):
        res = client.post('/api/products',
                          data=json.dumps({'price': 10.0}),
                          content_type='application/json')
        assert res.status_code == 400
        data = json.loads(res.data)
        assert 'error' in data

    def test_post_product_missing_price(self, client):
        res = client.post('/api/products',
                          data=json.dumps({'name': 'Widget'}),
                          content_type='application/json')
        assert res.status_code == 400

    def test_post_product_invalid_price(self, client):
        res = client.post('/api/products',
                          data=json.dumps({'name': 'Widget', 'price': 'abc'}),
                          content_type='application/json')
        assert res.status_code == 400

    def test_get_product_invalid_id(self, client):
        res = client.get('/api/products/invalid-id-format')
        assert res.status_code == 400

    def test_delete_product_invalid_id(self, client):
        res = client.delete('/api/products/bad-id')
        assert res.status_code == 400

    def test_metrics_endpoint(self, client):
        res = client.get('/metrics')
        assert res.status_code == 200

    def test_404_for_unknown_route(self, client):
        res = client.get('/unknown/route')
        assert res.status_code == 404


class TestValidation:
    def test_post_no_body(self, client):
        res = client.post('/api/products', content_type='application/json')
        assert res.status_code == 400

    def test_put_invalid_id(self, client):
        res = client.put('/api/products/not-a-mongo-id',
                         data=json.dumps({'name': 'Updated'}),
                         content_type='application/json')
        assert res.status_code == 400
