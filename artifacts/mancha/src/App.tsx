import { Route, Switch, Router as WouterRouter } from 'wouter';
import Home from './legacy-app/page';
import QaWorkbench from './legacy-app/qa/page';

function App() {
  return (
    <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/qa" component={QaWorkbench} />
        <Route>
          <Home />
        </Route>
      </Switch>
    </WouterRouter>
  );
}

export default App;
