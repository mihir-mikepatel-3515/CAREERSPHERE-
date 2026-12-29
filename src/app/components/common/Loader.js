import RoyalLoader from "./RoyalLoader";
export default function Loader({fullScreen, ...props}) {
  return <RoyalLoader variant={fullScreen?"fullscreen":"inline"} {...props}/>;
}
