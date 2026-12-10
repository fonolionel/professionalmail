import './AuthBrand.css';

function AuthBrand() {
  return (
    <div className="auth-brand" aria-label="ProfessionalMail">
      <img src={`${process.env.PUBLIC_URL}/favicon.svg`} alt="" />
      <span>Professional<span>Mail</span></span>
    </div>
  );
}

export default AuthBrand;
