import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronRight, ChevronLeft, Check } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import '../styles/Auth.css'
import '../styles/Registration.css'

// Helper functions to convert range strings to numbers
const convertEmployeeCount = (range) => {
  const mapping = {
    '1-10': 5,
    '11-50': 30,
    '51-200': 100,
    '201-500': 350,
    '500+': 1000
  }
  return mapping[range] || parseInt(range) || 0
}

const convertMonthlyVolume = (range) => {
  const mapping = {
    '<100k': 50000,
    '100k-1m': 500000,
    '1m-5m': 3000000,
    '5m-10m': 7500000,
    '10m+': 50000000
  }
  return mapping[range] || parseFloat(range) || 0
}

export default function Register() {
  const navigate = useNavigate()
  const { register } = useAuth()
  const [step, setStep] = useState(1)
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState({})

  const [formData, setFormData] = useState({
    company_name: '',
    company_type: '',
    website: '',
    employee_count: '',
    expected_monthly_volume: '',
    address: '',
    city: '',
    state: '',
    zip: '',
    contact_email: '',
    contact_phone: '',
    contact_name: '',
    password: '',
    confirm_password: ''
  })

  const [selectedPlan, setSelectedPlan] = useState(null)

  const plans = [
    {
      id: 'starter',
      name: 'Starter',
      price: 99,
      volume: '<$1M/month',
      users: 5,
      features: ['ACH Transfers', 'Basic Wire', '1 Approval Level', 'Email Support']
    },
    {
      id: 'professional',
      name: 'Professional',
      price: 299,
      volume: '$1M-$10M/month',
      users: 20,
      features: ['ACH + Wire + RTP', 'Advanced Compliance', '3 Approval Levels', 'API Access', 'Phone Support'],
      popular: true
    },
    {
      id: 'enterprise',
      name: 'Enterprise',
      price: 'Custom',
      volume: '$10M+/month',
      users: 'Unlimited',
      features: ['All Payment Types', 'Unlimited Approval Levels', 'Unlimited API', '24/7 Dedicated Support', 'White Label'],
    }
  ]

  const validateStep = (stepNum) => {
    const newErrors = {}

    if (stepNum === 1) {
      if (!formData.company_name) newErrors.company_name = 'Company name is required'
      if (!formData.company_type) newErrors.company_type = 'Company type is required'
      if (!formData.website) newErrors.website = 'Website is required'
      if (!formData.employee_count) newErrors.employee_count = 'Employee count is required'
      if (!formData.expected_monthly_volume) newErrors.expected_monthly_volume = 'Expected volume is required'
      if (!formData.address) newErrors.address = 'Address is required'
    }

    if (stepNum === 2) {
      if (!selectedPlan) newErrors.plan = 'Please select a plan'
    }

    if (stepNum === 3) {
      if (!formData.contact_email) newErrors.contact_email = 'Email is required'
      if (!formData.contact_phone) newErrors.contact_phone = 'Phone is required'
      if (!formData.contact_name) newErrors.contact_name = 'Name is required'
    }

    if (stepNum === 4) {
      if (!formData.password) newErrors.password = 'Password is required'
      if (formData.password.length < 8) newErrors.password = 'Password must be at least 8 characters'
      if (formData.password !== formData.confirm_password) newErrors.confirm_password = 'Passwords do not match'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleNext = () => {
    if (validateStep(step)) {
      setStep(step + 1)
    }
  }

  const handlePrev = () => {
    if (step > 1) {
      setStep(step - 1)
      setErrors({})
    }
  }

  const handleSubmit = async () => {
    if (!validateStep(step)) return

    setLoading(true)
    try {
      const registrationData = {
        ...formData,
        employee_count: convertEmployeeCount(formData.employee_count),
        expected_monthly_volume: convertMonthlyVolume(formData.expected_monthly_volume),
        plan: selectedPlan
      }
      const response = await register(registrationData)

      // After successful registration, navigate to login
      // The user can then log in with their credentials
      navigate('/login', {
        state: { message: 'Registration successful! Please log in with your credentials.' }
      })
    } catch (error) {
      setErrors({ submit: error.message })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-container">
      <div className="auth-card registration-card">
        <div className="auth-header">
          <div className="auth-logo">💳</div>
          <h1>PayFlow</h1>
          <p>Start your journey</p>
        </div>

        {/* Progress */}
        <div className="registration-progress">
          <div className="progress-bar">
            <div className="progress-fill" style={{ width: `${(step / 4) * 100}%` }}></div>
          </div>
          <p className="progress-text">Step {step} of 4</p>
        </div>

        {/* Step 1: Company Info */}
        {step === 1 && (
          <div className="registration-step">
            <h2>Company Information</h2>
            <div className="form-grid">
              <div className="form-group full">
                <label>Company Name</label>
                <input
                  type="text"
                  value={formData.company_name}
                  onChange={(e) => setFormData({ ...formData, company_name: e.target.value })}
                  placeholder="Acme Corporation"
                  className={errors.company_name ? 'error' : ''}
                />
                {errors.company_name && <span className="error-text">{errors.company_name}</span>}
              </div>

              <div className="form-group">
                <label>Company Type</label>
                <select
                  value={formData.company_type}
                  onChange={(e) => setFormData({ ...formData, company_type: e.target.value })}
                  className={errors.company_type ? 'error' : ''}
                >
                  <option value="">Select type...</option>
                  <option value="manufacturing">Manufacturing</option>
                  <option value="technology">Technology</option>
                  <option value="finance">Finance</option>
                  <option value="healthcare">Healthcare</option>
                  <option value="retail">Retail</option>
                  <option value="other">Other</option>
                </select>
                {errors.company_type && <span className="error-text">{errors.company_type}</span>}
              </div>

              <div className="form-group">
                <label>Employee Count</label>
                <select
                  value={formData.employee_count}
                  onChange={(e) => setFormData({ ...formData, employee_count: e.target.value })}
                  className={errors.employee_count ? 'error' : ''}
                >
                  <option value="">Select...</option>
                  <option value="1-10">1-10</option>
                  <option value="11-50">11-50</option>
                  <option value="51-200">51-200</option>
                  <option value="201-500">201-500</option>
                  <option value="500+">500+</option>
                </select>
                {errors.employee_count && <span className="error-text">{errors.employee_count}</span>}
              </div>

              <div className="form-group full">
                <label>Website</label>
                <input
                  type="url"
                  value={formData.website}
                  onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                  placeholder="https://company.com"
                  className={errors.website ? 'error' : ''}
                />
                {errors.website && <span className="error-text">{errors.website}</span>}
              </div>

              <div className="form-group full">
                <label>Expected Monthly Volume</label>
                <select
                  value={formData.expected_monthly_volume}
                  onChange={(e) => setFormData({ ...formData, expected_monthly_volume: e.target.value })}
                  className={errors.expected_monthly_volume ? 'error' : ''}
                >
                  <option value="">Select...</option>
                  <option value="<100k">Less than $100K</option>
                  <option value="100k-1m">$100K - $1M</option>
                  <option value="1m-5m">$1M - $5M</option>
                  <option value="5m-10m">$5M - $10M</option>
                  <option value="10m+">$10M+</option>
                </select>
                {errors.expected_monthly_volume && <span className="error-text">{errors.expected_monthly_volume}</span>}
              </div>

              <div className="form-group full">
                <label>Address</label>
                <input
                  type="text"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  placeholder="123 Business St"
                  className={errors.address ? 'error' : ''}
                />
                {errors.address && <span className="error-text">{errors.address}</span>}
              </div>

              <div className="form-group">
                <label>City</label>
                <input
                  type="text"
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  placeholder="New York"
                />
              </div>

              <div className="form-group">
                <label>State</label>
                <input
                  type="text"
                  value={formData.state}
                  onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                  placeholder="NY"
                  maxLength="2"
                />
              </div>

              <div className="form-group">
                <label>ZIP Code</label>
                <input
                  type="text"
                  value={formData.zip}
                  onChange={(e) => setFormData({ ...formData, zip: e.target.value })}
                  placeholder="10001"
                />
              </div>
            </div>
          </div>
        )}

        {/* Step 2: Plan Selection */}
        {step === 2 && (
          <div className="registration-step">
            <h2>Choose Your Plan</h2>
            {errors.plan && <div className="error-alert">{errors.plan}</div>}
            <div className="plans-grid">
              {plans.map((plan) => (
                <div
                  key={plan.id}
                  className={`plan-card ${selectedPlan === plan.id ? 'selected' : ''} ${plan.popular ? 'popular' : ''}`}
                  onClick={() => setSelectedPlan(plan.id)}
                >
                  {plan.popular && <div className="popular-badge">Most Popular</div>}
                  <h3>{plan.name}</h3>
                  <div className="plan-price">${plan.price}{plan.price !== 'Custom' && '/mo'}</div>
                  <div className="plan-info">
                    <div>Vol: {plan.volume}</div>
                    <div>Users: {plan.users}</div>
                  </div>
                  <ul className="plan-features">
                    {plan.features.map((feature, i) => (
                      <li key={i}>✓ {feature}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Step 3: Contact Info */}
        {step === 3 && (
          <div className="registration-step">
            <h2>Contact Information</h2>
            <div className="form-grid">
              <div className="form-group full">
                <label>Full Name</label>
                <input
                  type="text"
                  value={formData.contact_name}
                  onChange={(e) => setFormData({ ...formData, contact_name: e.target.value })}
                  placeholder="John Smith"
                  className={errors.contact_name ? 'error' : ''}
                />
                {errors.contact_name && <span className="error-text">{errors.contact_name}</span>}
              </div>

              <div className="form-group full">
                <label>Email Address</label>
                <input
                  type="email"
                  value={formData.contact_email}
                  onChange={(e) => setFormData({ ...formData, contact_email: e.target.value })}
                  placeholder="john@company.com"
                  className={errors.contact_email ? 'error' : ''}
                />
                {errors.contact_email && <span className="error-text">{errors.contact_email}</span>}
              </div>

              <div className="form-group full">
                <label>Phone Number</label>
                <input
                  type="tel"
                  value={formData.contact_phone}
                  onChange={(e) => setFormData({ ...formData, contact_phone: e.target.value })}
                  placeholder="(555) 000-0000"
                  className={errors.contact_phone ? 'error' : ''}
                />
                {errors.contact_phone && <span className="error-text">{errors.contact_phone}</span>}
              </div>
            </div>
          </div>
        )}

        {/* Step 4: Set Password */}
        {step === 4 && (
          <div className="registration-step">
            <h2>Set Your Password</h2>
            <div className="form-grid">
              <div className="form-group full">
                <label>Password</label>
                <input
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  placeholder="••••••••"
                  className={errors.password ? 'error' : ''}
                />
                {errors.password && <span className="error-text">{errors.password}</span>}
              </div>

              <div className="form-group full">
                <label>Confirm Password</label>
                <input
                  type="password"
                  value={formData.confirm_password}
                  onChange={(e) => setFormData({ ...formData, confirm_password: e.target.value })}
                  placeholder="••••••••"
                  className={errors.confirm_password ? 'error' : ''}
                />
                {errors.confirm_password && <span className="error-text">{errors.confirm_password}</span>}
              </div>
            </div>
          </div>
        )}

        {errors.submit && <div className="error-alert">{errors.submit}</div>}

        {/* Navigation */}
        <div className="registration-nav">
          <button
            onClick={handlePrev}
            disabled={step === 1}
            className="btn-nav btn-prev"
          >
            <ChevronLeft size={18} /> Back
          </button>

          {step < 4 ? (
            <button onClick={handleNext} className="btn-nav btn-next">
              Next <ChevronRight size={18} />
            </button>
          ) : (
            <button onClick={handleSubmit} disabled={loading} className="btn-nav btn-submit">
              {loading ? 'Creating Account...' : 'Complete Registration'}
            </button>
          )}
        </div>
      </div>

      <div className="auth-sidebar">
        <h2>Join Thousands of Companies</h2>
        <p>Simplify your payment processes with PayFlow.</p>
        <ul className="auth-features">
          <li>✓ Easy Setup</li>
          <li>✓ Enterprise Security</li>
          <li>✓ Fast Support</li>
          <li>✓ Proven Compliance</li>
        </ul>
      </div>
    </div>
  )
}
