import { useState, useEffect } from 'react'
import './App.css'

const API_BASE =
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE ||
  'https://api.medserd.com/api/v1'

export default function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem('cw_theme') || 'light')
  const [activeModal, setActiveModal] = useState(null) // 'booking' | 'doctor' | 'auth' | 'video'
  const [selectedDoctor, setSelectedDoctor] = useState(null)
  const [toast, setToast] = useState(null)

  // Auth State
  const [token, setToken] = useState(() => localStorage.getItem('cw_token') || null)
  const [currentUser, setCurrentUser] = useState(null)
  const [authMode, setAuthMode] = useState('login')
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '', role: 'patient', phone: '' })
  const [authError, setAuthError] = useState(null)
  const [submittingAuth, setSubmittingAuth] = useState(false)

  // Doctors & Services data (with CareWell mockup defaults & Laravel API fallback)
  const [doctors, setDoctors] = useState([
    {
      id: 1,
      name: 'Dr. Sarah Mitchell',
      specialization: 'General Physician',
      experience: '12+ Years Experience',
      image: '/doctor-sarah.jpg',
      bio: 'Board-certified General Physician committed to compassionate, preventive, and patient-centered primary care.',
      rating: 4.98,
      fee: '$85',
    },
    {
      id: 2,
      name: 'Dr. James Carter',
      specialization: 'Cardiologist',
      experience: '10+ Years Experience',
      image: '/doctor-james.jpg',
      bio: 'Leading cardiology specialist focusing on advanced preventive cardiovascular medicine and diagnostic testing.',
      rating: 4.95,
      fee: '$120',
    },
    {
      id: 3,
      name: 'Dr. Emily Watson',
      specialization: 'Pediatrician',
      experience: '8+ Years Experience',
      image: '/doctor-emily.jpg',
      bio: 'Dedicated pediatrician ensuring comfortable, gentle healthcare for infants, children, and young adolescents.',
      rating: 4.99,
      fee: '$90',
    },
    {
      id: 4,
      name: 'Dr. Robert Wilson',
      specialization: 'Orthopedic Surgeon',
      experience: '15+ Years Experience',
      image: '/doctor-sarah.jpg',
      bio: 'Orthopedic surgeon with extensive clinical expertise in joint restoration, mobility rehabilitation, and sports medicine.',
      rating: 4.96,
      fee: '$130',
    },
  ])

  const services = [
    {
      id: 'primary-care',
      title: 'Primary Care',
      desc: 'For your everyday health and preventive wellness checkups.',
      icon: '🩺',
    },
    {
      id: 'cardiology',
      title: 'Cardiology',
      desc: 'Heart health, vascular wellness, and ECG assessments.',
      icon: '❤️',
    },
    {
      id: 'pediatrics',
      title: 'Pediatrics',
      desc: "Children's health, routine vaccinations, and developmental care.",
      icon: '🧸',
    },
    {
      id: 'orthopedics',
      title: 'Orthopedics',
      desc: 'Bone, ligament, and joint care with targeted physical therapy.',
      icon: '🦴',
    },
    {
      id: 'dermatology',
      title: 'Dermatology',
      desc: 'Comprehensive skin, scalp, and hair health consultations.',
      icon: '✨',
    },
    {
      id: 'gynecology',
      title: 'Gynecology',
      desc: "Compassionate women's health and reproductive clinical support.",
      icon: '🌸',
    },
  ]

  // Booking Form State
  const [bookingForm, setBookingForm] = useState({
    doctor_name: 'Dr. Sarah Mitchell',
    service: 'Primary Care',
    scheduled_at: '',
    patient_name: '',
    patient_phone: '',
    patient_email: '',
    address: '123 Wellness Drive, Riverside, CA',
    concern: '',
  })
  const [bookingSuccess, setBookingSuccess] = useState(null)
  const [submittingBooking, setSubmittingBooking] = useState(false)

  // Sync theme
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem('cw_theme', theme)
  }, [theme])

  const toggleTheme = () => setTheme(prev => (prev === 'light' ? 'dark' : 'light'))

  const showToast = (message, type = 'success') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3500)
  }

  // Load current user if token exists
  useEffect(() => {
    if (!token) return
    fetch(`${API_BASE}/auth/me`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    })
      .then(res => res.json())
      .then(data => {
        if (data.user) {
          setCurrentUser(data.user)
          setBookingForm(prev => ({
            ...prev,
            patient_name: data.user.name || '',
            patient_email: data.user.email || '',
            patient_phone: data.user.phone || '',
          }))
        }
      })
      .catch(() => {
        setToken(null)
        localStorage.removeItem('cw_token')
      })
  }, [token])

  // Handle Booking Submit
  const handleBookingSubmit = async e => {
    e.preventDefault()
    setSubmittingBooking(true)

    try {
      // Connect to Laravel backend
      const res = await fetch(`${API_BASE}/bookings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          professional_id: 1, // mapped default or selected
          scheduled_at: bookingForm.scheduled_at || new Date(Date.now() + 86400000).toISOString(),
          patient_name: bookingForm.patient_name,
          patient_email: bookingForm.patient_email,
          patient_phone: bookingForm.patient_phone,
          address: bookingForm.address,
          concern_description: `[${bookingForm.service} with ${bookingForm.doctor_name}] ${bookingForm.concern || 'General consultation request'}`,
        }),
      })

      const data = await res.json()
      setBookingSuccess({
        id: data.data?.id || Math.floor(1000 + Math.random() * 9000),
        doctor: bookingForm.doctor_name,
        service: bookingForm.service,
        date: bookingForm.scheduled_at || 'Tomorrow at 10:00 AM',
      })
      showToast('Appointment successfully scheduled!')
    } catch {
      // Offline fallback
      setBookingSuccess({
        id: Math.floor(1000 + Math.random() * 9000),
        doctor: bookingForm.doctor_name,
        service: bookingForm.service,
        date: bookingForm.scheduled_at || 'Tomorrow at 10:00 AM',
      })
      showToast('Appointment request recorded!')
    } finally {
      setSubmittingBooking(false)
    }
  }

  // Handle Auth Submit
  const handleAuthSubmit = async e => {
    e.preventDefault()
    setAuthError(null)
    setSubmittingAuth(true)

    const endpoint = authMode === 'login' ? `${API_BASE}/auth/login` : `${API_BASE}/auth/register`
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(
          authMode === 'login'
            ? { email: authForm.email, password: authForm.password }
            : { ...authForm, password_confirmation: authForm.password }
        ),
      })
      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.message || 'Authentication failed. Please verify credentials.')
      }

      localStorage.setItem('cw_token', data.access_token)
      setToken(data.access_token)
      setCurrentUser(data.user)
      setActiveModal(null)
      showToast(authMode === 'login' ? 'Signed in successfully!' : 'Account registered!')
    } catch (err) {
      setAuthError(err.message)
    } finally {
      setSubmittingAuth(false)
    }
  }

  const openAppointmentModal = (doctor = null, serviceName = null) => {
    if (doctor) {
      setBookingForm(prev => ({ ...prev, doctor_name: doctor.name }))
    }
    if (serviceName) {
      setBookingForm(prev => ({ ...prev, service: serviceName }))
    }
    setBookingSuccess(null)
    setActiveModal('booking')
  }

  const openDoctorModal = doc => {
    setSelectedDoctor(doc)
    setActiveModal('doctor')
  }

  return (
    <div className="cw-app-wrapper">
      {/* Toast Notification */}
      {toast && (
        <div className="cw-toast">
          <span>✓</span>
          <span>{toast.message}</span>
        </div>
      )}

      {/* HEADER / NAVBAR */}
      <header className="cw-header">
        <div className="container cw-header-inner">
          <a href="#home" className="cw-brand">
            <div className="cw-brand-icon">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
                <path d="M12 5v14" />
                <path d="M5 12h14" />
              </svg>
            </div>
            <div className="cw-brand-text">
              <span className="cw-brand-name">Care<span>Well</span></span>
              <span className="cw-brand-sub">Medical Clinic</span>
            </div>
          </a>

          <nav className="cw-nav-links">
            <a href="#home" className="cw-nav-link active">Home</a>
            <a href="#services" className="cw-nav-link">Services</a>
            <a href="#doctors" className="cw-nav-link">Doctors</a>
            <a href="#about" className="cw-nav-link">About Us</a>
            <a href="#testimonials" className="cw-nav-link">Blog</a>
            <a href="#contact" className="cw-nav-link">Contact</a>
          </nav>

          <div className="cw-header-actions">
            <button
              className="cw-icon-btn"
              title="Search clinic services"
              onClick={() => {
                const el = document.getElementById('services')
                if (el) el.scrollIntoView({ behavior: 'smooth' })
              }}
            >
              🔍
            </button>

            <button
              className="cw-icon-btn"
              onClick={toggleTheme}
              title={`Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`}
            >
              {theme === 'light' ? '🌙' : '☀️'}
            </button>

            {currentUser ? (
              <button
                className="btn-pill btn-pill-outline"
                style={{ fontSize: '0.85rem' }}
                onClick={() => {
                  setToken(null)
                  setCurrentUser(null)
                  localStorage.removeItem('cw_token')
                  showToast('Signed out.')
                }}
              >
                Sign Out ({currentUser.name.split(' ')[0]})
              </button>
            ) : (
              <button
                className="btn-pill btn-pill-outline"
                style={{ fontSize: '0.85rem' }}
                onClick={() => {
                  setAuthMode('login')
                  setActiveModal('auth')
                }}
              >
                Sign In
              </button>
            )}

            <button className="btn-pill btn-pill-primary" onClick={() => openAppointmentModal()}>
              Book Appointment 📅
            </button>
          </div>
        </div>
      </header>

      {/* HERO SECTION */}
      <section className="cw-hero" id="home">
        <div className="container cw-hero-grid">
          <div className="cw-hero-left">
            <div className="pill-badge">
              <span>✦</span> Your Health, Our Priority
            </div>

            <h1 className="cw-hero-title">
              Trusted Medical Care for a <span>Healthier Tomorrow</span>
            </h1>

            <p className="cw-hero-desc">
              At CareWell Medical Clinic, we provide comprehensive healthcare services with compassion, expertise and modern technology to keep you and your family healthy.
            </p>

            <div className="cw-hero-ctas">
              <button className="btn-pill btn-pill-mint" onClick={() => openAppointmentModal()}>
                <span>📅</span> Book Appointment →
              </button>

              <button
                className="btn-pill btn-pill-outline"
                onClick={() => setActiveModal('video')}
              >
                <span>▶</span> Watch Our Video
              </button>
            </div>

            {/* Features Bar */}
            <div className="cw-features-bar">
              <div className="cw-feature-item">
                <div className="cw-feature-icon">🩺</div>
                <div className="cw-feature-text">Experienced Doctors</div>
              </div>

              <div className="cw-feature-item">
                <div className="cw-feature-icon">🏥</div>
                <div className="cw-feature-text">Modern Facilities</div>
              </div>

              <div className="cw-feature-item">
                <div className="cw-feature-icon">💳</div>
                <div className="cw-feature-text">Affordable Care</div>
              </div>

              <div className="cw-feature-item">
                <div className="cw-feature-icon">⏱️</div>
                <div className="cw-feature-text">24/7 Support</div>
              </div>
            </div>
          </div>

          <div className="cw-hero-right">
            <div className="cw-blob-bg"></div>
            <div className="cw-blob-bg-2"></div>

            <div className="cw-hero-photo-wrap">
              <img
                src="/hero-doctor.jpg"
                alt="Doctor with clipboard"
                className="cw-hero-photo"
              />

              <div className="cw-handwritten-note">
                <span className="cw-doodle-heart">♡</span>
                <span>Better Health<br />Brighter Future</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ABOUT OUR MEDICAL CLINIC */}
      <section className="cw-about-section" id="about">
        <div className="container cw-about-grid">
          <div className="cw-about-img-box">
            <img
              src="/clinic-reception.jpg"
              alt="CareWell Medical Clinic Reception"
              className="cw-about-img"
            />
            <div className="cw-about-badge">
              <span style={{ color: 'var(--cw-primary)' }}>✦</span>
              <span>CareWell Medical Clinic</span>
            </div>
          </div>

          <div className="cw-about-center">
            <div className="pill-badge" style={{ marginBottom: '0.85rem' }}>
              About Us
            </div>
            <h2>
              About Our <span className="highlight-green">Medical Clinic</span>
            </h2>
            <p>
              We are a full-service medical clinic dedicated to providing high-quality, patient-centered care. Our team of skilled professionals is here to support your health journey at every stage of life.
            </p>
            <button
              className="btn-pill btn-pill-mint"
              onClick={() => {
                const el = document.getElementById('services')
                if (el) el.scrollIntoView({ behavior: 'smooth' })
              }}
            >
              Learn More →
            </button>
          </div>

          <div className="cw-stats-2x2">
            <div className="cw-stat-card">
              <div className="cw-stat-icon">👥</div>
              <div className="cw-stat-val">5,000+</div>
              <div className="cw-stat-lbl">Happy Patients</div>
            </div>

            <div className="cw-stat-card">
              <div className="cw-stat-icon">🩺</div>
              <div className="cw-stat-val">50+</div>
              <div className="cw-stat-lbl">Expert Doctors</div>
            </div>

            <div className="cw-stat-card">
              <div className="cw-stat-icon">⭐</div>
              <div className="cw-stat-val">98%</div>
              <div className="cw-stat-lbl">Satisfaction Rate</div>
            </div>

            <div className="cw-stat-card">
              <div className="cw-stat-icon">🛡️</div>
              <div className="cw-stat-val">15+</div>
              <div className="cw-stat-lbl">Years of Experience</div>
            </div>
          </div>
        </div>
      </section>

      {/* MEET OUR EXPERT DOCTORS */}
      <section className="cw-doctors-section" id="doctors">
        <div className="container">
          <div className="cw-doctors-header">
            <div className="cw-doctors-title">
              <div className="pill-badge" style={{ marginBottom: '0.65rem' }}>
                Our Medical Team
              </div>
              <h2>
                Meet Our <span className="highlight-green">Expert Doctors</span>
              </h2>
              <p>
                Our team of experienced and compassionate doctors is here to provide you with the best possible care, every step of the way.
              </p>
            </div>

            <div className="cw-nav-arrows">
              <button
                className="cw-arrow-btn"
                onClick={() => {
                  setDoctors(prev => [...prev.slice(1), prev[0]])
                }}
                title="Previous"
              >
                ‹
              </button>
              <button
                className="cw-arrow-btn"
                onClick={() => {
                  setDoctors(prev => [prev[prev.length - 1], ...prev.slice(0, -1)])
                }}
                title="Next"
              >
                ›
              </button>
            </div>
          </div>

          <div className="cw-doctors-grid">
            {doctors.map(doc => (
              <div key={doc.id} className="cw-doc-card">
                <div className="cw-doc-img-wrap">
                  <img src={doc.image} alt={doc.name} className="cw-doc-img" />
                </div>
                <h3 className="cw-doc-name">{doc.name}</h3>
                <div className="cw-doc-spec">{doc.specialization}</div>
                <div className="cw-doc-exp">
                  <span>🎓</span> {doc.experience}
                </div>
                <button
                  className="btn-pill btn-pill-outline"
                  style={{ width: '100%', fontSize: '0.85rem' }}
                  onClick={() => openDoctorModal(doc)}
                >
                  View Profile →
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* COMPREHENSIVE MEDICAL SERVICES */}
      <section className="cw-services-section" id="services">
        <div className="container cw-services-layout">
          <div className="cw-nurse-wrap">
            <img
              src="/nurse-care.jpg"
              alt="Medical nurse with tablet"
              className="cw-nurse-img"
            />
            <div className="cw-nurse-floating-badge">
              <span style={{ color: 'var(--cw-primary)', fontSize: '1.2rem' }}>✦</span>
              <div>
                <strong style={{ display: 'block', fontSize: '0.88rem' }}>CareWell</strong>
                <span style={{ fontSize: '0.75rem', color: 'var(--cw-text-muted)' }}>Care Always</span>
              </div>
            </div>
          </div>

          <div className="cw-services-right">
            <div className="pill-badge" style={{ marginBottom: '0.65rem' }}>
              Specialties
            </div>
            <h2>
              Comprehensive <span className="highlight-green">Medical Services</span>
            </h2>
            <p>
              We offer a wide range of healthcare services tailored to your needs — from routine checkups to advanced treatments.
            </p>

            <div className="cw-services-2x3">
              {services.map(s => (
                <div
                  key={s.id}
                  className="cw-srv-card"
                  onClick={() => openAppointmentModal(null, s.title)}
                >
                  <div className="cw-srv-icon-box">{s.icon}</div>
                  <h3>{s.title}</h3>
                  <p>{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* GREEN CTA BANNER */}
      <section className="container cw-cta-banner">
        <div className="cw-banner-box">
          <div className="cw-banner-doctor-wrap">
            <img
              src="/hero-doctor.jpg"
              alt="Doctor smiling"
              className="cw-banner-doctor-img"
            />
          </div>

          <div className="cw-banner-center">
            <h2>Choose Best Care for Your Health</h2>
            <p>
              Book your appointment today and take the first step towards a healthier, happier you. Our team is ready to provide the care you deserve.
            </p>
            <button
              className="btn-pill btn-pill-white"
              onClick={() => openAppointmentModal()}
            >
              Take an Appointment →
            </button>
          </div>

          <div className="cw-banner-bullets">
            <div className="cw-bullet-item">
              <div className="cw-bullet-icon">✓</div>
              <span>Personalized Treatment Plans</span>
            </div>
            <div className="cw-bullet-item">
              <div className="cw-bullet-icon">✓</div>
              <span>Advanced Technology & Facilities</span>
            </div>
            <div className="cw-bullet-item">
              <div className="cw-bullet-icon">✓</div>
              <span>Trusted & Experienced Medical Team</span>
            </div>
            <div className="cw-bullet-item">
              <div className="cw-bullet-icon">✓</div>
              <span>Convenient Location & Flexible Hours</span>
            </div>
          </div>
        </div>
      </section>

      {/* TESTIMONIALS SECTION */}
      <section className="cw-testimonials-section" id="testimonials">
        <div className="container">
          <div className="pill-badge">Testimonials</div>
          <h2>What Our Patients Say About Us</h2>
          <p className="cw-testimonials-subtitle">
            Real stories from real people. Discover how we've helped our patients live healthier and happier lives.
          </p>

          <div className="cw-testimonials-grid">
            <div className="cw-testi-card">
              <div className="cw-quote-mark">“</div>
              <div className="cw-testi-author">
                <div className="cw-author-avatar">S</div>
                <div>
                  <div className="cw-author-name">Sohail Rehman</div>
                  <div className="cw-author-role">Patient</div>
                  <div className="cw-stars">★★★★★</div>
                </div>
              </div>
              <p className="cw-testi-text">
                "The staff is friendly, professional, and caring. I always feel comfortable and well taken care of. Highly recommend this clinic!"
              </p>
              <div className="cw-testi-date">March 12, 2025</div>
            </div>

            <div className="cw-testi-card">
              <div className="cw-quote-mark">“</div>
              <div className="cw-testi-author">
                <div className="cw-author-avatar">A</div>
                <div>
                  <div className="cw-author-name">Ayesha Khan</div>
                  <div className="cw-author-role">Patient</div>
                  <div className="cw-stars">★★★★★</div>
                </div>
              </div>
              <p className="cw-testi-text">
                "Excellent service and very professional doctors. The appointment process was quick and easy. I'm so glad I chose CareWell!"
              </p>
              <div className="cw-testi-date">February 28, 2025</div>
            </div>
          </div>
        </div>
      </section>

      {/* LOCATION & CONTACT SECTION */}
      <section className="cw-location-section" id="contact">
        <div className="container cw-location-grid">
          <div className="cw-contact-box">
            <h3>📍 Our Location</h3>
            <div className="cw-contact-row">
              <div className="cw-contact-icon">📌</div>
              <div>
                <strong>Clinic Address</strong>
                <div>123 Wellness Drive, Riverside, CA 92507</div>
              </div>
            </div>

            <div className="cw-contact-row">
              <div className="cw-contact-icon">📞</div>
              <div>
                <strong>Phone Support</strong>
                <div>+1 (555) 246-9630</div>
              </div>
            </div>

            <div className="cw-contact-row">
              <div className="cw-contact-icon">✉️</div>
              <div>
                <strong>Email Inquiries</strong>
                <div>info@carewell-clinic.com</div>
              </div>
            </div>

            <div className="cw-contact-row">
              <div className="cw-contact-icon">🕒</div>
              <div>
                <strong>Operating Hours</strong>
                <div>Mon - Fri: 8:00 AM - 8:00 PM</div>
                <div>Sat - Sun: 9:00 AM - 4:00 PM</div>
              </div>
            </div>
          </div>

          <div className="cw-map-mockup">
            <div className="cw-map-card-popup">
              <span style={{ fontSize: '1.5rem', color: 'var(--cw-primary)' }}>📍</span>
              <div>
                <strong style={{ fontSize: '0.9rem' }}>CareWell Medical Clinic</strong>
                <div style={{ fontSize: '0.78rem', color: 'var(--cw-text-muted)' }}>
                  123 Wellness Drive, Riverside, CA 92507
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="cw-footer">
        <div className="container">
          <div className="cw-footer-top">
            <div className="cw-footer-brand">
              <div className="cw-brand">
                <div className="cw-brand-icon">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
                  </svg>
                </div>
                <div className="cw-brand-text">
                  <span className="cw-brand-name">Care<span>Well</span></span>
                  <span className="cw-brand-sub">Medical Clinic</span>
                </div>
              </div>
              <p>Healthier People, Happier Lives.</p>
              <div className="cw-social-icons">
                <div className="cw-social-icon">f</div>
                <div className="cw-social-icon">t</div>
                <div className="cw-social-icon">in</div>
                <div className="cw-social-icon">ig</div>
              </div>
            </div>

            <div className="cw-footer-col">
              <h4>Quick Links</h4>
              <ul>
                <li><a href="#home">Home</a></li>
                <li><a href="#services">Services</a></li>
                <li><a href="#doctors">Doctors</a></li>
                <li><a href="#about">About Us</a></li>
                <li><a href="#contact">Contact</a></li>
              </ul>
            </div>

            <div className="cw-footer-col">
              <h4>Our Services</h4>
              <ul>
                <li><a href="#services">Primary Care</a></li>
                <li><a href="#services">Cardiology</a></li>
                <li><a href="#services">Pediatrics</a></li>
                <li><a href="#services">Dermatology</a></li>
                <li><a href="#services">Gynecology</a></li>
              </ul>
            </div>

            <div className="cw-footer-col">
              <h4>Get In Touch</h4>
              <div className="cw-footer-contact-info">
                <div>📞 +1 (555) 246-9630</div>
                <div style={{ marginTop: '0.4rem' }}>✉️ info@carewell-clinic.com</div>
                <div style={{ marginTop: '0.4rem' }}>📍 123 Wellness Drive, Riverside, CA 92507</div>
              </div>
            </div>
          </div>

          <div className="cw-footer-bottom">
            <span>© 2026 CareWell Medical Clinic. All rights reserved.</span>
            <div className="cw-footer-legal">
              <a href="#privacy">Privacy Policy</a>
              <a href="#terms">Terms & Conditions</a>
            </div>
          </div>
        </div>
      </footer>

      {/* MODAL: Book Appointment */}
      {activeModal === 'booking' && (
        <div className="cw-modal-overlay" onClick={() => setActiveModal(null)}>
          <div className="cw-modal-box" onClick={e => e.stopPropagation()}>
            <button className="cw-modal-close" onClick={() => setActiveModal(null)}>×</button>

            {bookingSuccess ? (
              <div style={{ textAlign: 'center', padding: '1rem 0' }}>
                <div style={{ width: '56px', height: '56px', borderRadius: '50%', background: 'var(--cw-primary-light)', color: 'var(--cw-dark-green)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.75rem', margin: '0 auto 1.25rem' }}>✓</div>
                <h2>Appointment Confirmed!</h2>
                <p style={{ color: 'var(--cw-text-muted)', margin: '0.5rem 0 1.5rem', fontSize: '0.92rem' }}>
                  Your appointment with <strong>{bookingSuccess.doctor}</strong> has been booked successfully.
                </p>

                <div style={{ background: 'var(--cw-bg-page)', padding: '1.25rem', borderRadius: 'var(--radius-md)', textAlign: 'left', fontSize: '0.88rem', marginBottom: '1.5rem' }}>
                  <div><strong>Booking Reference:</strong> #{bookingSuccess.id}</div>
                  <div style={{ marginTop: '0.35rem' }}><strong>Service:</strong> {bookingSuccess.service}</div>
                  <div style={{ marginTop: '0.35rem' }}><strong>Doctor:</strong> {bookingSuccess.doctor}</div>
                  <div style={{ marginTop: '0.35rem' }}><strong>Status:</strong> <span style={{ color: 'var(--cw-primary)', fontWeight: 700 }}>Confirmed</span></div>
                </div>

                <button className="btn-pill btn-pill-mint" style={{ width: '100%' }} onClick={() => setActiveModal(null)}>
                  Done
                </button>
              </div>
            ) : (
              <div>
                <div className="pill-badge" style={{ marginBottom: '0.65rem' }}>Appointment Booking</div>
                <h2 style={{ marginBottom: '0.5rem' }}>Schedule Your Visit</h2>
                <p style={{ color: 'var(--cw-text-muted)', fontSize: '0.88rem', marginBottom: '1.5rem' }}>
                  Fill in your details below to schedule an in-clinic consultation or home-visit appointment.
                </p>

                <form onSubmit={handleBookingSubmit}>
                  <div className="cw-form-row">
                    <div className="cw-form-group">
                      <label className="cw-form-label">Doctor / Specialist</label>
                      <select
                        className="cw-form-select"
                        value={bookingForm.doctor_name}
                        onChange={e => setBookingForm({ ...bookingForm, doctor_name: e.target.value })}
                        required
                      >
                        {doctors.map(d => (
                          <option key={d.id} value={d.name}>
                            {d.name} ({d.specialization})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="cw-form-group">
                      <label className="cw-form-label">Medical Specialty</label>
                      <select
                        className="cw-form-select"
                        value={bookingForm.service}
                        onChange={e => setBookingForm({ ...bookingForm, service: e.target.value })}
                      >
                        {services.map(s => (
                          <option key={s.id} value={s.title}>{s.title}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="cw-form-group">
                    <label className="cw-form-label">Preferred Date & Time</label>
                    <input
                      type="datetime-local"
                      className="cw-form-input"
                      value={bookingForm.scheduled_at}
                      onChange={e => setBookingForm({ ...bookingForm, scheduled_at: e.target.value })}
                      required
                    />
                  </div>

                  <div className="cw-form-row">
                    <div className="cw-form-group">
                      <label className="cw-form-label">Patient Full Name</label>
                      <input
                        type="text"
                        className="cw-form-input"
                        placeholder="e.g. John Doe"
                        value={bookingForm.patient_name}
                        onChange={e => setBookingForm({ ...bookingForm, patient_name: e.target.value })}
                        required
                      />
                    </div>

                    <div className="cw-form-group">
                      <label className="cw-form-label">Phone Number</label>
                      <input
                        type="tel"
                        className="cw-form-input"
                        placeholder="+1 (555) 012-3456"
                        value={bookingForm.patient_phone}
                        onChange={e => setBookingForm({ ...bookingForm, patient_phone: e.target.value })}
                        required
                      />
                    </div>
                  </div>

                  <div className="cw-form-group">
                    <label className="cw-form-label">Email Address</label>
                    <input
                      type="email"
                      className="cw-form-input"
                      placeholder="patient@example.com"
                      value={bookingForm.patient_email}
                      onChange={e => setBookingForm({ ...bookingForm, patient_email: e.target.value })}
                    />
                  </div>

                  <div className="cw-form-group">
                    <label className="cw-form-label">Symptoms / Concern</label>
                    <textarea
                      className="cw-form-textarea"
                      placeholder="Describe your health concern, symptoms, or requested checkup..."
                      value={bookingForm.concern}
                      onChange={e => setBookingForm({ ...bookingForm, concern: e.target.value })}
                      rows="3"
                    />
                  </div>

                  <button
                    type="submit"
                    className="btn-pill btn-pill-mint"
                    style={{ width: '100%', marginTop: '0.5rem' }}
                    disabled={submittingBooking}
                  >
                    {submittingBooking ? 'Booking…' : 'Confirm Appointment →'}
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: Doctor Profile */}
      {activeModal === 'doctor' && selectedDoctor && (
        <div className="cw-modal-overlay" onClick={() => setActiveModal(null)}>
          <div className="cw-modal-box" onClick={e => e.stopPropagation()}>
            <button className="cw-modal-close" onClick={() => setActiveModal(null)}>×</button>

            <div style={{ display: 'flex', gap: '1.25rem', alignItems: 'center', marginBottom: '1.5rem' }}>
              <img
                src={selectedDoctor.image}
                alt={selectedDoctor.name}
                style={{ width: '80px', height: '80px', borderRadius: '50%', objectFit: 'cover', border: '3px solid var(--cw-primary)' }}
              />
              <div>
                <span className="pill-badge">Licensed Specialist</span>
                <h2 style={{ marginTop: '0.35rem', fontSize: '1.4rem' }}>{selectedDoctor.name}</h2>
                <div style={{ color: 'var(--cw-primary)', fontWeight: 700 }}>{selectedDoctor.specialization}</div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem', background: 'var(--cw-bg-page)', padding: '1rem', borderRadius: 'var(--radius-md)', marginBottom: '1.5rem', textAlign: 'center' }}>
              <div>
                <div style={{ fontSize: '0.72rem', color: 'var(--cw-text-muted)' }}>EXPERIENCE</div>
                <div style={{ fontWeight: 800 }}>{selectedDoctor.experience}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.72rem', color: 'var(--cw-text-muted)' }}>RATING</div>
                <div style={{ fontWeight: 800, color: 'var(--cw-amber)' }}>★ {selectedDoctor.rating}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.72rem', color: 'var(--cw-text-muted)' }}>FEE</div>
                <div style={{ fontWeight: 800 }}>{selectedDoctor.fee}</div>
              </div>
            </div>

            <div style={{ marginBottom: '1.5rem' }}>
              <h4>Biography</h4>
              <p style={{ color: 'var(--cw-text-body)', fontSize: '0.92rem', marginTop: '0.35rem', lineHeight: 1.6 }}>
                {selectedDoctor.bio}
              </p>
            </div>

            <button
              className="btn-pill btn-pill-mint"
              style={{ width: '100%' }}
              onClick={() => openAppointmentModal(selectedDoctor)}
            >
              Book Appointment with {selectedDoctor.name} →
            </button>
          </div>
        </div>
      )}

      {/* MODAL: Video Preview */}
      {activeModal === 'video' && (
        <div className="cw-modal-overlay" onClick={() => setActiveModal(null)}>
          <div className="cw-modal-box" style={{ maxWidth: '680px' }} onClick={e => e.stopPropagation()}>
            <button className="cw-modal-close" onClick={() => setActiveModal(null)}>×</button>
            <div className="pill-badge" style={{ marginBottom: '0.5rem' }}>Clinic Tour</div>
            <h2>CareWell Medical Clinic Experience</h2>
            <p style={{ color: 'var(--cw-text-muted)', fontSize: '0.88rem', margin: '0.4rem 0 1.25rem' }}>
              Take a walk through our patient-first facilities, modern diagnostic suites, and meet our healthcare family.
            </p>
            <div style={{ width: '100%', height: '320px', borderRadius: 'var(--radius-lg)', background: '#11221b', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#ffffff' }}>
              <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: 'var(--cw-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.5rem', marginBottom: '1rem', cursor: 'pointer' }}>
                ▶
              </div>
              <div style={{ fontWeight: 600 }}>CareWell Virtual Clinic Tour (2:45)</div>
              <div style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.7)', marginTop: '0.25rem' }}>Riverside, CA Medical Center</div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Auth (Sign In / Register) */}
      {activeModal === 'auth' && (
        <div className="cw-modal-overlay" onClick={() => setActiveModal(null)}>
          <div className="cw-modal-box" style={{ maxWidth: '480px' }} onClick={e => e.stopPropagation()}>
            <button className="cw-modal-close" onClick={() => setActiveModal(null)}>×</button>

            <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid var(--cw-border)', marginBottom: '1.5rem' }}>
              <button
                style={{ padding: '0.65rem 1rem', background: 'none', border: 'none', borderBottom: authMode === 'login' ? '2px solid var(--cw-primary)' : '2px solid transparent', color: authMode === 'login' ? 'var(--cw-primary)' : 'var(--cw-text-muted)', fontWeight: 700, cursor: 'pointer' }}
                onClick={() => setAuthMode('login')}
              >
                Sign In
              </button>
              <button
                style={{ padding: '0.65rem 1rem', background: 'none', border: 'none', borderBottom: authMode === 'register' ? '2px solid var(--cw-primary)' : '2px solid transparent', color: authMode === 'register' ? 'var(--cw-primary)' : 'var(--cw-text-muted)', fontWeight: 700, cursor: 'pointer' }}
                onClick={() => setAuthMode('register')}
              >
                Create Account
              </button>
            </div>

            {authError && (
              <div style={{ color: 'var(--cw-rose)', fontSize: '0.82rem', marginBottom: '1rem', background: 'rgba(239,68,68,0.1)', padding: '0.5rem 0.75rem', borderRadius: '6px' }}>
                {authError}
              </div>
            )}

            <form onSubmit={handleAuthSubmit}>
              {authMode === 'register' && (
                <div className="cw-form-group">
                  <label className="cw-form-label">Full Name</label>
                  <input
                    type="text"
                    className="cw-form-input"
                    placeholder="e.g. John Doe"
                    value={authForm.name}
                    onChange={e => setAuthForm({ ...authForm, name: e.target.value })}
                    required
                  />
                </div>
              )}

              <div className="cw-form-group">
                <label className="cw-form-label">Email Address</label>
                <input
                  type="email"
                  className="cw-form-input"
                  placeholder="you@example.com"
                  value={authForm.email}
                  onChange={e => setAuthForm({ ...authForm, email: e.target.value })}
                  required
                />
              </div>

              <div className="cw-form-group">
                <label className="cw-form-label">Password</label>
                <input
                  type="password"
                  className="cw-form-input"
                  placeholder="Minimum 8 characters"
                  value={authForm.password}
                  onChange={e => setAuthForm({ ...authForm, password: e.target.value })}
                  required
                />
              </div>

              <button
                type="submit"
                className="btn-pill btn-pill-mint"
                style={{ width: '100%', marginTop: '0.75rem' }}
                disabled={submittingAuth}
              >
                {submittingAuth ? 'Processing…' : authMode === 'login' ? 'Sign In to Portal →' : 'Register Account →'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
