const LoadingState = ({ title, message }) => (
  <div className="loading-state">
    <div className="loading-spinner" />
    <div>
      <h2>{title}</h2>
      <p>{message}</p>
    </div>
  </div>
)

export default LoadingState

