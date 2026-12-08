# Giveaway Studio | CIS 455
I wanted a way to revisit a giveaway game and figure out exactly where I handed my opponent a win. In Giveaway Studio a player can enter a position, compare three candidate lines, and take either side against the engine. Short lessons teach the opening 1.e3 and the forced captures that make this game different from chess. My proposed AWS services are API Gateway for the public address, Lambda for move validation and search, and S3 for the page and deployment files.

## Run locally
Use Node.js 22 or newer. From the cloned repository, run npm ci, then npm start and open http://localhost:4550. Run npm test to verify the engine and rules.

## Run in Learner Lab
Start the lab. In its authorized AWS CloudShell in us-east-1, clone this repository, enter GiveawayStudio and run bash deploy.sh. Requires Node.js 22+, npm, the AWS CLI, zip, and access to S3, Lambda, API Gateway v2 and CloudFormation with the existing LabRole. The script prints the public HTTPS address after an end-to-end check that loads the page, finds a winning sacrifice, plays the bot reply, and verifies the winner. Open it and run Find best moves before your defense. If your lab restricts CloudShell, use a terminal configured for the active Learner Lab session. Keep credentials outside this project. To clean up, delete the giveaway-studio CloudFormation stack and then empty and delete its dedicated S3 bucket. The script keeps earlier code bundles until cleanup.

## Three-minute demo
1. In Opening school choose Offer the last pawn. Click d3 then d4. Black has to capture and White wins.
2. In Position lab load 8/8/8/2p5/8/3P4/8/8 w - - 0 1. Click Find best moves. Read the first continuation and compare the other pawn move if offered.
3. Choose Play this position. Move the pawn and observe the result. In Bot arena start a fresh game as Black against Full engine. Paste an invalid FEN in Position lab to demonstrate error handling.
4. Use Watkins's external opening tree for deeper opening theory. A short search from the initial board can prefer another move. The solved opener and finite engine evaluation answer different questions.

## Architecture and defense
Open Architecture.pdf. Its editable Graphviz source is architecture.dot; paste into https://dreampuf.github.io/GraphvizOnline/ to edit. The diagram describes the supplied stack. Verify against your deployed resources before submitting. The browser saves each training tab’s position and moves in local storage. Returning to a tab or refreshing restores its board. If storage is unavailable, the app keeps the current session in memory. No accounts or database are required.
- API Gateway supplies HTTPS and routes the same-origin page and JSON requests. An EC2 server would require managing uptime and TLS. If the gateway fails, all new requests fail.
- Lambda runs chessops and Fairy-Stockfish. It replays and validates the submitted moves before starting search. The browser receives legal moves, SAN history or ranked lines. Lambda avoids an always-running engine server for a small class demo. Each analysis consumes CPU, and cold starts may be visible. The engine queue prevents overlapping searches inside a process. A Lambda failure stops all new moves and page loads.
- S3 keeps page content private and allows a page change without a Lambda code update. The function reads it for GET requests. If S3 is unavailable, new page loads fail while open boards can still submit moves. Serving through Lambda adds a round trip and request cost. At higher traffic use cached static delivery, gateway throttling, and cache engine responses using position, repetition history and search settings.
- The public endpoint is anonymous. LabRole is pre-existing and may grant broader permissions than production needs. The template grants API Gateway invoke permission for this API. S3 public access is blocked. There are no outside APIs on the engine path.
- game.mjs handles rules and replay, engine.mjs translates search settings into UCI commands, handler.mjs routes requests, index.html handles interactions and lessons, stack.yml defines infrastructure, and deploy.sh uploads artifacts and checks the public route.
- Search scores are relative to the moving side. Full engine uses maximum skill and a 2.3-second time budget. No bot has a measured human rating. Draws use automatic threefold repetition and fifty-move adjudication. Imported FEN has no earlier repetition history.
- For the AI reflection, reproduce one test yourself and explain what it catches. For example, test.mjs checks king promotion and en passant because both affect the legal move set. Describe your own observed results during the defense.
- Submission still requires deployment in your active lab and a repository accessible to kenancasey. After verifying the live URL, include it and the repository URL in Canvas.

## Credits
Fairy-Stockfish WebAssembly by Fabian Fichter and contributors (https://github.com/fairy-stockfish/fairy-stockfish.wasm); chessops by Niklas Fiekas (https://github.com/niklasf/chessops). See bundled licenses and the pinned package lock. Opening theory: Mark Watkins, Losing Chess solution, https://magma.maths.usyd.edu.au/~watkins/LOSING_CHESS/ . The two endgame traps are illustrative exercises. Try the h-pawn queen trade to see a two-capture opening sequence.

## Training workflows

- **Game review** accepts a single antichess PGN. It follows the main line, including custom FEN starts. You can also choose **Review my decisions** in Bot arena. Pick White or Black to scan that side's decisions. The review skips compulsory moves with only one legal option and keeps up to three opportunities to retry. You can stop a long scan after the current move.
- A decision is flagged only when two unrestricted searches agree on the same alternative and a two-candidate search shows an estimated advantage of at least 1.5 evaluation units at the same depth. Mate scores are treated as wins or losses. These are coaching estimates. A shallow search can miss opportunities. Position lab's **Analyze deeper** gives any position a seven-second search.
- Select **Explore line** to step through a continuation and see when there is exactly one legal reply. **Return to position** restores your starting point. **Set up board** lets you place or erase pieces and select the side to move. **Download PGN** exports the board's played history.
- In Opening school, **Opening drill · White** varies Black's reply after e3. **Opening drill · Black** lets you choose either pawn offer and practice the continuation. Missed studies are queued for another attempt.

### Load previous games from Lichess
Open **Game review**, enter a public Lichess username, and select **Load recent games**. Select any result to load its moves and review the player's side. The app remembers the username on this browser and refreshes when Game review opens after five minutes. Load older games ten at a time, or use **Forget player**. The browser requests public, finished antichess games directly from Lichess. No token or password is needed. Chess.com’s separate Variants archive has no verified public Giveaway history endpoint; compatible two-player PGNs can be imported manually.
