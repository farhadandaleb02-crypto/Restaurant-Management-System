const path = require('path');
const express = require('express');
const session = require('express-session');
const methodOverride = require('method-override');
const passport = require('passport');

const configurePassport = require('./config/passport');
const apiRoutes = require('./routes/api.routes');
const webRoutes = require('./routes/web.routes');
const { errorHandler, notFoundHandler } = require('./middlewares/error.middleware');

const app = express();

configurePassport(passport);

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(
  session({
    secret: process.env.SESSION_SECRET || 'change_me',
    resave: false,
    saveUninitialized: false,
  })
);
app.use(passport.initialize());
app.use(passport.session());
app.use(methodOverride('_method'));

app.use((req, res, next) => {
  res.locals.currentUser = req.user || null;
  next();
});

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', service: 'restaurant-management-system' });
});

app.use('/api', apiRoutes);
app.use('/', webRoutes);
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
