function ver(){
    db.collection("paciente").length().then((querySnapshot)=> {
        querySnapshot.forEach((doc) => {
            document.getElementById("imprimir").innerHTML=`${doc.data().nombre}`
            
        });
    });
}