
process.env.TZ = 'UTC';

var express = require('express');
const path = require('path');
const { errorHandler } = require('./middleware/responseHandler');
const runMigrations = require('./database/createTable');
const security = require('./middleware/security');
const cors = require('cors');

var app = express();


const dotenv = require('dotenv').config();
const port = process.env.PORT;

var baseUrl = __dirname;


app.use(cors());
app.use(security);
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));


(async () => {
    try {
        await runMigrations();
    } catch (err) {
        process.exit(1);
    }
})();

app.use('/api/users', require('./routes/userRoutes'));
app.use('/api/teams', require('./routes/teamRoutes'));
app.use('/api/projects', require('./routes/projectRoutes'));
app.use('/api/tasks', require('./routes/taskRoutes'));

app.use((req, res, next) => {
    return res.status(404).json({
        status: 404,
        message: "API route not found"
    });


});


app.use(errorHandler);

app.listen(port, function () {
    console.log(`Server running on port ${port}`);
});
