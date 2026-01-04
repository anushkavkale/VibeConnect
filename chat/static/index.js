console.log("Sanity check from index.js.");

// focus 'roomInput' when user opens the page
document.querySelector("#roomInput").focus();

// submit if the user presses the enter key
document.querySelector("#roomInput").onkeyup = function(e) {
    if (e.keyCode === 13) {  // enter key
        document.querySelector("#roomConnect").click();
    }
};

// redirect to '/<roomInput>/'
document.querySelector("#roomConnect").onclick = function() {
    let roomName = document.querySelector("#roomInput").value;
    console.log("Joining room:", roomName);
    console.log("Redirecting to:", "chat/" + roomName + "/");
    window.location.pathname = "chat/" + roomName + "/";
}

// redirect to '/<roomSelect>/'
document.querySelector("#roomSelect").onchange = function() {
    let roomName = document.querySelector("#roomSelect").value.split(" (")[0];
    console.log("Selected room:", roomName);
    console.log("Redirecting to:", "chat/" + roomName + "/");
    window.location.pathname = "chat/" + roomName + "/";
}
