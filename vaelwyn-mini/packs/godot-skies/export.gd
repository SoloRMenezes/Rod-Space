extends SceneTree
func _initialize():
    call_deferred("export_textures")
func export_textures():
    for n in range(1, 8):
        var tex = load("res://SourceCode/textures/clouds/clouds_%02d.tres" % n)
        var img = tex.get_image()
        var attempts = 0
        while img == null and attempts < 6000:
            await process_frame
            img = tex.get_image()
            attempts += 1
        if img == null:
            push_error("No image for %d" % n)
            quit(1)
            return
        var result = img.save_png("res://clouds_%02d.png" % n)
        print(n, " ", img.get_size(), " ", result)
    quit()
