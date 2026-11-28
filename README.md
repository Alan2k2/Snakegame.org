# Snakegame.org

Snake Arcade is a browser version of the Java Swing project. It supports keyboard and touch controls, adjustable speed, pause and restart, and a best score saved in the browser.

## Run locally

From the checkout, run `python3 -m http.server 3000 --directory web` and open `http://localhost:3000`. Use the arrow keys, W/A/S/D, or the on-screen controls to steer. On a touch screen, you can also swipe the board. The game starts on Space or when you select **Play game**. Press R to restart.

In **Classic**, hitting a wall ends the run. In **Wrap**, the snake crosses to the opposite edge, and every fifth fruit is a gold diamond worth three points. In **Obstacles**, navigate a fixed maze of blocks. In **Daily Challenge**, players at the same point in a run with the same moves get the same food placements. The challenge uses Normal speed and resets at midnight UTC. Hitting the snake’s body ends any mode. Best scores are stored in your browser, with a separate record for each mode and each Daily Challenge. The Fruit counter tracks how many pieces you ate, independent of bonus points. New runs begin with a three-second countdown. The **Sound** button enables optional arcade tones and remembers your preference.

## Deploy to Render

In the Render dashboard, create a **Blueprint** and connect this GitHub repository on the `main` branch. Render reads `render.yaml` and publishes the `web` directory as a static site. The browser game needs no backend or environment variables.

## Original Java Swing game

<body>
<h4>
  <font family="Times New Roman" color="green">
  <ul color="green">
    <li> The game contains Some errors,  i will update latter</li>
    <li> its an simple game to set by java developers</li>
    <li> just play, fun with Java.</li>
    <li> Install java SDK into your machine</li>
    <li> Copy this code and save " Main.java".</li>
    <li> open cmd (Command Prompt).</li>
    <li> Run normal as a java program.</li>
  </ul>
</font>
</h4>
  <a href="snake.java"> source code </a>

  <br><br>
    <a href="https://github.com/Alan2k2/Snakegame.org/tree/main" > Page  </a>
<video src="https://github.com/Alan2k2/Snakegame.org/assets/140711697/d6eb5d0e-9291-423a-aedb-7df7bbb145a9" type="video/mp4">
</video>
</body>
