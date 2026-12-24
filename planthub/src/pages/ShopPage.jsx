import { useState, useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Search, ShoppingCart, Eye, Heart } from 'lucide-react';
import { useCart } from '../hooks/useCart';
import { useWishlist } from '../hooks/useWishlist';
import { supabase } from '../lib/supabase';
import { formatCurrency } from '../utils/formatters';
import { PRODUCTS } from '../utils/constants';
import { trackViewItemList } from '../services/analytics';
import '../styles/shop.css';

const ShopPage = () => {
  const [searchParams] = useSearchParams();
  const initialSort = searchParams.get('sort') || 'newest';
  const initialCategory = searchParams.get('category') || 'All';

  const [allProducts, setAllProducts] = useState([...PRODUCTS]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [lightFilter, setLightFilter] = useState('All');
  const [careFilter, setCareFilter] = useState('All');
  const [sortBy, setSortBy] = useState(initialSort);

  const { addToCart } = useCart();
  const { toggleWishlist, isInWishlist } = useWishlist();
  const [addedItem, setAddedItem] = useState(null);

  const handleAddToCart = (product) => {
    addToCart(product);
    setAddedItem(product.id);
    setTimeout(() => setAddedItem(null), 2000);
  };

  useEffect(() => {
    let active = true;
    const fetchProducts = async () => {
      if (!supabase) {
        if (active) setAllProducts([...PRODUCTS]);
        return;
      }
      try {
        const { data, error } = await supabase.from('products').select('*');
        if (error) {
          console.error('Error fetching products:', error);
        }
        if (active) {
          setAllProducts(data && data.length > 0 ? [...data] : [...PRODUCTS]);
        }
      } catch (err) {
        console.error('Error fetching products:', err);
        if (active) setAllProducts([...PRODUCTS]);
      }
    };
    fetchProducts();
    return () => {
      active = false;
    };
  }, []);

  const products = useMemo(() => {
    let result = [...allProducts];

    if (searchTerm.trim()) {
      const q = searchTerm.trim().toLowerCase();
      result = result.filter((p) => (p.name || '').toLowerCase().includes(q));
    }

    if (selectedCategory !== 'All') {
      if (selectedCategory === 'Indoor') {
        result = result.filter((p) => ['Indoor', 'Succulent'].includes(p.category));
      } else if (selectedCategory === 'Outdoor') {
        result = result.filter((p) => ['Fruit', 'Herb', 'Outdoor'].includes(p.category));
      } else {
        result = result.filter((p) => p.category === selectedCategory);
      }
    }

    if (lightFilter !== 'All') {
      result = result.filter(
        (p) => (p.lightReq || p.light_req || p.lightreq) === lightFilter
      );
    }

    if (careFilter !== 'All') {
      result = result.filter(
        (p) => (p.careLevel || p.care_level || p.carelevel) === careFilter
      );
    }

    if (sortBy === 'price-asc') result.sort((a, b) => a.price - b.price);
    else if (sortBy === 'price-desc') result.sort((a, b) => b.price - a.price);
    else if (sortBy === 'name-asc') result.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    else if (sortBy === 'popular') {
      result.sort((a, b) => (b.rating || b.reviews || 0) - (a.rating || a.reviews || 0));
    }

    return result;
  }, [allProducts, searchTerm, selectedCategory, lightFilter, careFilter, sortBy]);

  useEffect(() => {
    if (products.length > 0) {
      trackViewItemList(products, selectedCategory);
    }
  }, [products, selectedCategory]);

  return (
    <div className="shop-page container">
      <div className="shop-header">
        <h1>Shop Plants</h1>
        <p>Find the perfect green companion for your space.</p>
      </div>

      <div className="shop-controls">
        <div className="search-bar">
          <Search className="icon" />
          <input
            type="text"
            placeholder="Search plants..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="input"
          />
        </div>

        <div className="filters" style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="input"
            title="Indoor/Outdoor"
          >
            <option value="All">Placement (All)</option>
            <option value="Indoor">Indoor Plants</option>
            <option value="Outdoor">Outdoor Plants</option>
            <option value="Succulent">Succulents</option>
            <option value="Herb">Herbs</option>
            <option value="Fruit">Fruit Plants</option>
            <option value="Hybrid">Hybrid Plants</option>
            <option value="Rare">Rare Plants</option>
          </select>

          <select
            value={lightFilter}
            onChange={(e) => setLightFilter(e.target.value)}
            className="input"
            title="Sunlight Needs"
          >
            <option value="All">Sunlight (All)</option>
            <option value="Full Sun">Full Sun (तेज धूप)</option>
            <option value="Bright Direct">Bright Direct (सीधी धूप)</option>
            <option value="Bright Indirect">Bright Indirect (हल्की धूप)</option>
            <option value="Low to Bright">Low Light (कम रोशनी)</option>
          </select>

          <select
            value={careFilter}
            onChange={(e) => setCareFilter(e.target.value)}
            className="input"
            title="Care & Water Needs"
          >
            <option value="All">Water / Care (All)</option>
            <option value="Easy">Easy (कम पानी)</option>
            <option value="Beginner">Beginner (बहुत कम पानी)</option>
            <option value="Moderate">Moderate (नियमित पानी)</option>
            <option value="Advanced">Advanced (खास देखभाल)</option>
          </select>

          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="input">
            <option value="newest">Newest</option>
            <option value="popular">Most Popular</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="name-asc">Name: A to Z</option>
          </select>
        </div>
      </div>

      <div className="product-grid">
        {products.map((product) => (
          <div key={product.id} className="card product-card card-hover">
            <div className="product-image">
              <img
                src={
                  product.image ||
                  'https://images.unsplash.com/photo-1485955900006-10f4d324d411?auto=format&fit=crop&q=80&w=800'
                }
                alt={product.name}
              />
              {product.isNew && <span className="badge badge-success new-badge">New</span>}
              <div className="product-actions">
                <button
                  className={`btn ${addedItem === product.id ? 'btn-success' : 'btn-primary'} btn-icon`}
                  onClick={() => handleAddToCart(product)}
                  title="Add to Cart"
                >
                  <ShoppingCart size={18} />
                </button>
                <button
                  className={`btn btn-icon ${isInWishlist(product.id) ? 'btn-secondary' : 'btn-outline'}`}
                  onClick={() => toggleWishlist(product)}
                  title="Wishlist"
                  style={{ color: isInWishlist(product.id) ? 'var(--danger-500)' : 'inherit' }}
                >
                  <Heart size={18} fill={isInWishlist(product.id) ? 'currentColor' : 'none'} />
                </button>
                <Link to={`/product/${product.id}`} className="btn btn-secondary btn-icon" title="View Details">
                  <Eye size={18} />
                </Link>
              </div>
            </div>
            <div className="product-info">
              <h3>{product.name}</h3>
              <p className="category">{product.category}</p>
              <div className="price-row">
                <span className="price">{formatCurrency(product.price)}</span>
                <span className={`stock ${product.stock > 0 ? '' : 'out'}`}>
                  {product.stock > 0 ? 'In Stock' : 'Out of Stock'}
                </span>
              </div>
            </div>
          </div>
        ))}
        {products.length === 0 && (
          <div className="no-results">
            <p>No products found matching your criteria.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default ShopPage;
