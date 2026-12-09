import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faUser,
  faLock,
  faEye,
  faEyeSlash,
  faCircleNotch,
  faShieldHalved,
  faCircleExclamation,
  faFileInvoice,
  faChartColumn,
  faIndianRupeeSign,
  faCodeBranch,
} from '@fortawesome/free-solid-svg-icons'
import { LoginApiService } from '../api/login/login-api-service'
import { StorageService } from '../api/storage/storageService'
import { saveLoginDataAction, authLogout } from './components/state/loginSlice'
import { RootState } from '../state/store'
import { defaultAppPath } from '../billing/config/menu.config'
import billingConfig from '../billingConfig'
import logo from '../assets/images/logo.png'
import './Login.css'

const Login = () => {
  const loginUser = useSelector((s: RootState) => s.loginData)
  const dispatch = useDispatch()
  const navigate = useNavigate()

  const loginApiService: LoginApiService = new LoginApiService()
  const storageService: StorageService = new StorageService()
  const [user, setUser] = useState({ branchCode: '', userName: '', password: '' })
  const [requireBranchCode, setRequireBranchCode] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setUser((pre) => ({ ...pre, [name]: value }))
  }

  useEffect(() => {
    loginApiService.loginOptions()
      .then((res) => {
        setRequireBranchCode(Boolean(res?.data?.requireBranchCode))
      })
      .catch(() => setRequireBranchCode(false))
  }, [])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isSubmitting) return
    setErrorMessage('')
    setIsSubmitting(true)
    try {
      dispatch(authLogout())
      const payload = requireBranchCode
        ? user
        : { userName: user.userName, password: user.password }
      const response = await loginApiService.loginUser(payload)
      if (response?.success) {
        dispatch(saveLoginDataAction(response?.data))
        storageService.setToken(response?.data?.accessToken)
        navigate(defaultAppPath(response?.data?.moduleIds))
      } else {
        setErrorMessage(response?.data?.error || 'Login failed')
      }
    } catch (error: any) {
      if (error.code === 'ERR_NETWORK') {
        setErrorMessage('Network error. Check that the billing server is running.')
      } else {
        const msg = error?.response?.data?.data?.error || 'Login failed'
        setErrorMessage(msg)
        if (String(msg).toLowerCase().includes('branch')) {
          setRequireBranchCode(true)
        }
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  useEffect(() => {
    if (loginUser.authorized && storageService.getToken()) {
      navigate(defaultAppPath(loginUser.moduleIds))
    }
  }, [loginUser])

  return (
    <div className="login-page">
      <div className="login-board">
        <section className="login-brand">
          <img className="login-logo" src={logo} alt={billingConfig.appName} />
          <p className="login-kicker">Billing software</p>
          <h1 className="login-title">Bill smarter.<br />Grow faster.</h1>
          <p className="login-lead">
            One counter for invoices, stock, payments, and day close.
          </p>
          <ul className="login-feats">
            <li>
              <span><FontAwesomeIcon icon={faFileInvoice} /></span>
              Invoices
            </li>
            <li>
              <span><FontAwesomeIcon icon={faChartColumn} /></span>
              Reports
            </li>
            <li>
              <span><FontAwesomeIcon icon={faIndianRupeeSign} /></span>
              Payments
            </li>
          </ul>
        </section>

        <section className="login-form-side">
          <p className="login-form-kicker">Staff access</p>
          <h2 className="login-form-heading">Sign in</h2>
          <p className="login-form-sub">
            {requireBranchCode
              ? 'Use branch code, username, and password.'
              : 'Use your counter username and password.'}
          </p>

          {errorMessage && (
            <div className="login-alert" role="alert">
              <FontAwesomeIcon icon={faCircleExclamation} className="login-alert-icon" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleLogin}>
            {requireBranchCode && (
              <div className="login-field">
                <label htmlFor="login-branch">Branch code</label>
                <div className="login-input-wrap">
                  <FontAwesomeIcon icon={faCodeBranch} className="login-input-icon" />
                  <input
                    id="login-branch"
                    className="login-input"
                    type="text"
                    name="branchCode"
                    value={user.branchCode}
                    onChange={handleChange}
                    placeholder="Enter branch code"
                    autoFocus
                    autoComplete="off"
                    required
                    disabled={isSubmitting}
                  />
                </div>
              </div>
            )}
            <div className="login-field">
              <label htmlFor="login-username">Username</label>
              <div className="login-input-wrap">
                <FontAwesomeIcon icon={faUser} className="login-input-icon" />
                <input
                  id="login-username"
                  className="login-input"
                  type="text"
                  name="userName"
                  value={user.userName}
                  onChange={handleChange}
                  placeholder="Enter username"
                  autoFocus={!requireBranchCode}
                  autoComplete="username"
                  required
                  disabled={isSubmitting}
                />
              </div>
            </div>

            <div className="login-field">
              <label htmlFor="login-password">Password</label>
              <div className="login-input-wrap">
                <FontAwesomeIcon icon={faLock} className="login-input-icon" />
                <input
                  id="login-password"
                  className="login-input"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  value={user.password}
                  onChange={handleChange}
                  placeholder="Enter password"
                  autoComplete="current-password"
                  required
                  disabled={isSubmitting}
                />
                <button
                  type="button"
                  className="login-toggle"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  <FontAwesomeIcon icon={showPassword ? faEye : faEyeSlash} />
                </button>
              </div>
            </div>

            <button className="login-submit" type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <FontAwesomeIcon icon={faCircleNotch} className="login-spin" />
                  Signing in
                </>
              ) : (
                'Sign in'
              )}
            </button>
          </form>

          <p className="login-secure">
            <FontAwesomeIcon icon={faShieldHalved} />
            Encrypted session · © {new Date().getFullYear()} {billingConfig.appName}
          </p>
        </section>
      </div>
    </div>
  )
}

export default Login
