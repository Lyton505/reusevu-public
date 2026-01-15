const express = require('express');
const app = express();

app.use(express.json());

app.get('/', (req, res) => {
    res.send('Hello, this is the Ngrok test server!');
});

// Testing endpoint for GroupMe bot webhooks
app.post('/groupmebot1', (req, res) => {
    const message = req.body;
    console.log('GroupMe message:', message);

    res.sendStatus(200); // Must respond quickly
});

app.listen(3093, () => {
    console.log('Listening on port 3093 for GroupMe webhooks');
});
